import { createRoot } from "react-dom/client";
import { setCustomFetchApiKey } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";

const apiKey = import.meta.env.VITE_LEXLOG_API_KEY;
if (apiKey) {
  setCustomFetchApiKey(apiKey);
}

createRoot(document.getElementById("root")!).render(<App />);
