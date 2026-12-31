
require("dotenv").config();

const { getProfile } = require("./services/accszoneService");

const testConnection = async () => {
    try {
        console.log("Connecting to AccsZone...");

        const response = await getProfile();

        if (!response.success) {
            throw new Error("AccsZone returned an unsuccessful response");
        }

        console.log("\nAccsZone connection successful!");
        console.log("API response:", response.message || "Success");

        console.log(
            "Profile fields:",
            Object.keys(response.data || {})
        );

    } catch (error) {
        console.error("\nAccsZone connection failed!");
        console.error("Status:", error.status || "Connection error");
        console.error("Code:", error.code || "unknown");
        console.error("Message:", error.message);
    }
};

testConnection();
