"""Backend API tests for CineMatch AI."""

import unittest

from fastapi.testclient import TestClient

from app.main import app, get_recommender


class CineMatchAPITests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)
        cls.service = get_recommender()

    def test_root_and_health(self) -> None:
        r_root = self.client.get("/")
        self.assertEqual(r_root.status_code, 200)
        self.assertEqual(r_root.json()["project"], "CineMatch AI")
        self.assertEqual(r_root.json()["status"], "running")

        r_health = self.client.get("/health")
        self.assertEqual(r_health.status_code, 200)
        data = r_health.json()
        self.assertEqual(data["status"], "healthy")
        self.assertTrue(data["collaborative_model_loaded"])
        self.assertTrue(data["content_model_loaded"])
        self.assertEqual(data["movie_count"], 3883)
        self.assertEqual(data["default_hybrid_alpha"], 0.5)

    def test_debug_endpoints_removed(self) -> None:
        self.assertEqual(self.client.get("/debug/hybrid").status_code, 404)
        self.assertEqual(self.client.get("/debug/hybrid-calculation").status_code, 404)

    def test_collaborative_recommendations(self) -> None:
        resp = self.client.get("/recommendations/1841?top_n=10")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["user_id"], 1841)
        self.assertEqual(data["count"], 10)
        self.assertEqual(data["source"], "collaborative")
        self.assertFalse(data["is_cold_start"])

        seen = self.service.seen_by_user[1841]
        for rec in data["recommendations"]:
            self.assertNotIn(rec["movie_id"], seen)
            self.assertTrue(rec["title"])
            self.assertIn("predicted_rating", rec)

    def test_hybrid_recommendations_aligned_with_validated_pipeline(self) -> None:
        resp = self.client.get("/hybrid-recommendations/1841?top_n=10")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["user_id"], 1841)
        self.assertEqual(data["count"], 10)
        self.assertEqual(data["source"], "hybrid")
        self.assertFalse(data["is_cold_start"])
        self.assertEqual(data["weights"]["collaborative"], 0.5)
        self.assertEqual(data["weights"]["content"], 0.5)

        seen = self.service.seen_by_user[1841]
        recs = data["recommendations"]
        for rec in recs:
            self.assertNotIn(rec["movie_id"], seen)
            self.assertTrue(rec["title"])
            self.assertIn("hybrid_score", rec)

        # Matches verified Phase 1 evaluation output for user 1841 at alpha=0.5
        self.assertEqual(recs[0]["movie_id"], 1251)
        self.assertAlmostEqual(recs[0]["hybrid_score"], 0.4241, places=3)

    def test_popular_and_cold_start_fallback(self) -> None:
        r_pop = self.client.get("/popular?top_n=5")
        self.assertEqual(r_pop.status_code, 200)
        self.assertEqual(r_pop.json()["count"], 5)
        self.assertEqual(r_pop.json()["source"], "popularity_training_only")

        for endpoint in ("/recommendations/999999?top_n=5", "/hybrid-recommendations/999999?top_n=5"):
            resp = self.client.get(endpoint)
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertTrue(data["is_cold_start"])
            self.assertEqual(data["source"], "popularity_fallback")
            self.assertEqual(data["count"], 5)

    def test_movies_listing_search_and_genre(self) -> None:
        r_page = self.client.get("/movies?page=1&page_size=10")
        self.assertEqual(r_page.status_code, 200)
        data = r_page.json()
        self.assertEqual(data["total"], 3883)
        self.assertEqual(len(data["movies"]), 10)

        r_search = self.client.get("/movies?search=Toy%20Story&genre=Animation")
        self.assertEqual(r_search.status_code, 200)
        titles = [m["title"] for m in r_search.json()["movies"]]
        self.assertIn("Toy Story (1995)", titles)

    def test_movie_details_and_similar(self) -> None:
        r_detail = self.client.get("/movies/1")
        self.assertEqual(r_detail.status_code, 200)
        self.assertEqual(r_detail.json()["title"], "Toy Story (1995)")

        self.assertEqual(self.client.get("/movies/999999").status_code, 404)

        r_sim = self.client.get("/movies/1/similar?top_n=5")
        self.assertEqual(r_sim.status_code, 200)
        sim_data = r_sim.json()
        self.assertEqual(sim_data["count"], 5)
        sim_ids = [m["movie_id"] for m in sim_data["similar_movies"]]
        self.assertNotIn(1, sim_ids)

        self.assertEqual(self.client.get("/movies/999999/similar").status_code, 404)

    def test_user_history(self) -> None:
        r_known = self.client.get("/users/1841/history?limit=10")
        self.assertEqual(r_known.status_code, 200)
        known_data = r_known.json()
        self.assertTrue(known_data["is_known_user"])
        self.assertEqual(known_data["count"], 10)
        self.assertGreater(known_data["total_ratings"], 10)

        r_unknown = self.client.get("/users/999999/history")
        self.assertEqual(r_unknown.status_code, 200)
        unknown_data = r_unknown.json()
        self.assertFalse(unknown_data["is_known_user"])
        self.assertEqual(unknown_data["count"], 0)
        self.assertEqual(unknown_data["history"], [])

    def test_parameter_validation(self) -> None:
        self.assertEqual(self.client.get("/recommendations/0").status_code, 422)
        self.assertEqual(self.client.get("/movies/0").status_code, 422)
        self.assertEqual(self.client.get("/hybrid-recommendations/1841?alpha=1.5").status_code, 422)
        self.assertEqual(self.client.get("/hybrid-recommendations/1841?top_n=100").status_code, 422)
        self.assertEqual(self.client.get("/movies?page=0").status_code, 422)

    def test_cors_headers(self) -> None:
        r_allowed = self.client.get(
            "/health", headers={"Origin": "http://localhost:3000"}
        )
        self.assertEqual(
            r_allowed.headers.get("access-control-allow-origin"),
            "http://localhost:3000",
        )

        r_blocked = self.client.get(
            "/health", headers={"Origin": "http://untrusted.example"}
        )
        self.assertIsNone(r_blocked.headers.get("access-control-allow-origin"))


if __name__ == "__main__":
    unittest.main()
