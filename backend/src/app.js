const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const { clientOrigins } = require("./config/env");
const routes = require("./routes");
const { errorHandler } = require("./middleware/errorHandler");
const { notFoundHandler } = require("./middleware/notFoundHandler");

const app = express();

// Browsers reach the API through Vercel's /api rewrite and then Render's proxy: two hops.
// Trusting both makes req.ip (and so rate limiting) the client, not Vercel. Override
// with TRUST_PROXY_HOPS if the hosting changes.
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 2));

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || clientOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));
app.use(express.json({ limit: "2mb" }));
// Express 5 leaves req.body undefined when no parser ran; services expect an object.
app.use((req, res, next) => {
  req.body ??= {};
  next();
});
if (process.env.NODE_ENV !== "test") {
  app.use(morgan("dev"));
}

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "lexora-api" });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "lexora-api" });
});

app.use("/api", routes);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
