const express = require("express");
const cors = require("cors");
const axios = require("axios");
require("dotenv").config();
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const app = express();

// Security headers
app.use(helmet());

// CORS - temporary open during development
const allowedOrigins = [
    "https://airaware-frontend.onrender.com"
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    }
}));

// JSON request handling
app.use(express.json());

// API rate limiting
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }
});

app.use("/api", apiLimiter);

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

        const latitude = Number(lat);
        const longitude = Number(lon);

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 || latitude > 90 ||
            longitude < -180 || longitude > 180
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid latitude or longitude"
            });
        }

        const response = await axios.get(
            "https://air-quality-api.open-meteo.com/v1/air-quality",
            {
                params: {
                    latitude,
                    longitude,
                    current: "pm10,pm2_5,nitrogen_dioxide,ozone,carbon_monoxide"
                }
            }
        );

        res.json({
            success: true,
            data: response.data.current
        });

    } catch (error) {
        console.error("Air quality error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to fetch air quality data"
        });
    }
});

// Gemini AI Advice Route
app.post("/api/ai-advice", async (req, res) => {
    try {
        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({
                success: false,
                message: "Gemini API key is not configured"
            });
        }

        const { airQuality } = req.body;

        if (!airQuality || typeof airQuality !== "object") {
            return res.status(400).json({
                success: false,
                message: "Air quality readings are required"
            });
        }

        const allowedFields = [
            "pm10",
            "pm2_5",
            "nitrogen_dioxide",
            "ozone",
            "carbon_monoxide"
        ];

        const readings = {};

        for (const field of allowedFields) {
            const value = Number(airQuality[field]);

            if (airQuality[field] === undefined ||
                !Number.isFinite(value) || value < 0) {
                return res.status(400).json({
                    success: false,
                    message: `Valid ${field} reading is required`
                });
            }

            readings[field] = value;
        }

        const { GoogleGenAI } = await import("@google/genai");

        const ai = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });

        const prompt = `
You are AirAware, an urban air quality information assistant.

Analyze these pollutant concentrations in micrograms per cubic meter:
${JSON.stringify(readings)}

Provide:
1. A simple explanation of the readings.
2. Which pollutants have relatively higher readings.
3. Practical precautions people can consider.
4. A reminder that these readings alone do not establish an official AQI or medical diagnosis.

Use simple English. Be concise and do not invent AQI values or unsupported health thresholds.
`;

        const response = await Promise.race([
    ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: prompt
    }),
    new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Gemini API timeout after 20 seconds")), 20000)
    )
]);

        res.json({
            success: true,
            advice: response.text
        });

    } catch (error) {
    console.error("Gemini AI error:", error);

    res.status(500).json({
        success: false,
        message: "Unable to generate AI advice",
        error: error.message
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
console.log("Server process is active");