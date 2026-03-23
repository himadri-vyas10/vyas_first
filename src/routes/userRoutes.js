import { Router } from "express";
import { meHandler } from "../controllers/userController.js";
import { authMiddleware } from "../middleware/auth.js";

const router = Router();

router.get("/me", authMiddleware, meHandler);

export default router;
