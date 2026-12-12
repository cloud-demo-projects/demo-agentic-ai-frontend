import React, { useEffect, useState } from "react";
import { getStatus } from "../api/legacyApi";

const StatusBar = () => {
  const [status, setStatus] = useState("Checking...");

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const data = await getStatus();
        setStatus(
          `✅ Backend Active — Model: ${data.active_model_source} (${data.ollama_model})`
        );
      } catch {
        setStatus("❌ Cannot reach backend");
      }
    };
    fetchStatus();
  }, []);

  return (
    <div className="alert alert-secondary mt-3 text-center">
      {status}
    </div>
  );
};

export default StatusBar;
