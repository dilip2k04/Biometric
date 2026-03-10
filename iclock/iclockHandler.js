import { saveAttendance } from "../services/attendanceService.js";

export const handleDeviceRequest = (req, res) => {
  console.log("DEVICE REQUEST:", req.method, req.url);

  res.writeHead(200, {
    "Content-Type": "text/plain"
  });

  if (req.url.startsWith("/iclock/getrequest.aspx")) {
    res.end("OK\nC:0\n");
    return;
  }

  if (req.url.startsWith("/iclock/cdata.aspx")) {
    let body = "";

    req.on("data", chunk => {
      body += chunk.toString();
    });

    req.on("end", async () => {
      console.log("Device Data:");
      console.log(body);

      await processDeviceData(body);

      res.end("OK\n");
    });

    return;
  }

  res.end("OK\n");
};

async function processDeviceData(data) {
  const lines = data.split("\n");

  for (const line of lines) {
    if (!line.includes("\t")) continue;

    const parts = line.split("\t");

    const userId = parseInt(parts[0]);

    const timestamp = new Date(parts[1]);

    const button = parseInt(parts[2]);

    let type = "IN";
    let punchType = "REGULAR";

    if (button === 1) type = "OUT";
    if (button === 4) punchType = "OVERTIME";
    if (button === 5) {
      type = "OUT";
      punchType = "OVERTIME";
    }

    await saveAttendance(userId, timestamp, type, punchType);
  }
}