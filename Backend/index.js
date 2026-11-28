const express = require("express");
const cors = require("cors");
const axios = require("axios");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());
// Air Quality API Route
app.get("/api/air-quality", async (req, res) => {
    try {
        const { lat, lon } = req.query;

        if (!lat || !lon) {
            return res.status(400).json({
                success: false,
                message: "Latitude and longitude are required"
            });
        }

        const response = await axios.get(
            "https://air-quality-api.open-meteo.com/v1/air-quality",
            {
                params: {
                    latitude: lat,
                    longitude: lon,
                    current: "pm10,pm2_5,nitrogen_dioxide,ozone,carbon_monoxide"
                }
            }
        );

        res.json({
            success: true,
            data: response.data.current
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to fetch air quality data"
        });
    }
});

// Home route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to AirAware 🌍",
    status: "Server is running"
  });
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "AirAware Backend",
    status: "Healthy"
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`AirAware server running on port ${PORT}`);
});