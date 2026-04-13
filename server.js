const express = require("express");
const axios = require("axios");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(cors());

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Main endpoint: Classify name
app.get("/api/classify", async (req, res) => {
  try {
    const { name } = req.query;

    // Validation: Check if name parameter is missing or empty
    if (!name || name === "") {
      return res.status(400).json({
        status: "error",
        message: "Missing or empty name parameter",
      });
    }

    // Validation: Check if name is a string
    if (typeof name !== "string") {
      return res.status(422).json({
        status: "error",
        message: "name must be a string",
      });
    }

    // Call Genderize API
    const genderizeResponse = await axios.get(
      `https://api.genderize.io?name=${encodeURIComponent(name)}`,
      { timeout: 8000 }, // 8 second timeout for external API
    );

    const { gender, probability, count } = genderizeResponse.data;

    // Edge case: gender is null or count is 0
    if (gender === null || count === 0) {
      return res.status(200).json({
        status: "error",
        message: "No prediction available for the provided name",
      });
    }

    // Calculate is_confident: both conditions must pass
    const is_confident = probability >= 0.7 && count >= 100;

    // Generate processed_at timestamp in UTC ISO 8601
    const processed_at = new Date().toISOString();

    // Return success response
    return res.status(200).json({
      status: "success",
      data: {
        name: name.toLowerCase(),
        gender,
        probability,
        sample_size: count,
        is_confident,
        processed_at,
      },
    });
  } catch (error) {
    // Handle upstream/external API failures
    if (error.code === "ECONNABORTED" || error.code === "ENOTFOUND") {
      return res.status(502).json({
        status: "error",
        message: "Bad Gateway - External API unavailable",
      });
    }

    // Handle other errors
    return res.status(500).json({
      status: "error",
      message: "Internal Server Error",
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API endpoint: http://localhost:${PORT}/api/classify?name=john`);
});
