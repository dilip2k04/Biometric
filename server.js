import dotenv from "dotenv";
dotenv.config();

import express from "express";
import http from "http";
import connectDB from "./config/db.js";
import usersRoutes from "./routes/users.routes.js";
import { handleDeviceRequest } from "./iclock/iclockHandler.js";

const app = express();

app.use(express.json());

connectDB();

app.use("/users", usersRoutes);

app.get("/health", (req, res) => {
  res.json({
    status: "running",
    time: new Date()
  });
});

const iClockServer = http.createServer(handleDeviceRequest);

const PORT = process.env.PORT || 5000;
const ICLOCK_PORT = process.env.ICLOCK_PORT || 4370;

iClockServer.listen(ICLOCK_PORT, () => {
  console.log(`📡 iClock Server running on port ${ICLOCK_PORT}`);
});

app.listen(PORT, () => {
  console.log(`🚀 API running on port ${PORT}`);
});