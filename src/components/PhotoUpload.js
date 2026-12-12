import React, { useState } from "react";
import { analyzePhoto } from "../api/legacyApi";

const PhotoUpload = ({ setResult, setLoading }) => {
  const [file, setFile] = useState(null);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    try {
      const data = await analyzePhoto(file);
      setResult(data);
    } catch (err) {
      setResult({ error: "Upload failed: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-3 mt-3">
      <h5>Upload Meal Photo</h5>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files[0])}
      />
      <button className="btn btn-success mt-2" onClick={handleUpload}>
        Analyze Photo
      </button>
    </div>
  );
};

export default PhotoUpload;
