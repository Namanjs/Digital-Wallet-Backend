import dotenv from "dotenv";
import { ConnectDB } from "./src/config/db.js";
import { app } from './app.js'

dotenv.config({
    path: "./.env"
});

const PORT = process.env.PORT || 8000;

ConnectDB()
    .then(() => {
        app.on("error", (error) => {
            console.error("EXPRESS APP ERROR: ", error);
            throw error; //Port 5000 is busy, Server crash, mainly from app.listen
        });

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.log("MongoDB db connection failed !!!", error);
        process.exit(1);
    });