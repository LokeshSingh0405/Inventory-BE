require("dotenv").config();
require("./models/products.model.js");

const app = require("./app");
const sequelize = require("./config/db.js");


const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await sequelize.authenticate();

    console.log("MySQL Connected");

    await sequelize.sync({ alter: true });

    console.log("Database Synced.........");

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

startServer();