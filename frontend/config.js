// Where the backend lives.
// On your laptop -> local FastAPI. On the internet -> the deployed API on Render.
const LOCAL_API = "http://127.0.0.1:8000";
const PRODUCTION_API = "https://dailyledger-api-x7k2.onrender.com"; // we'll confirm this after deploying (Step 13C)

const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? LOCAL_API : PRODUCTION_API;