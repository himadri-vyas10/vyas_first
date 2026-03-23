import app from "./app.js";
import { PORT } from "./config/env.js";
import { initDb } from "./db/mongo.js";

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to init DB", err);
    process.exit(1);
  });
