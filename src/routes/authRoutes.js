import { Router } from "express";
import {
  forgotPasswordHandler,
  loginRequestHandler,
  loginVerifyHandler,
  resetPasswordHandler,
  signupRequestHandler,
  signupVerifyHandler,
} from "../controllers/authController.js";

const router = Router();

router.post("/signup-request", signupRequestHandler);
router.post("/signup-verify", signupVerifyHandler);
router.post("/login-request", loginRequestHandler);
router.post("/login-verify", loginVerifyHandler);
router.post("/forgot-password", forgotPasswordHandler);
router.post("/reset-password", resetPasswordHandler);

export default router;
