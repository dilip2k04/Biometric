import express from "express";
import {
  getUsers,
  updatePhone
} from "../controllers/users.controller.js";

const router = express.Router();

router.get("/", getUsers);

router.post("/:id/phone", updatePhone);

export default router;