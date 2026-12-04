import { useEffect, useState } from "react";
import { Cpu, Database, Layers, ShieldAlert } from "lucide-react";
import { fetchModelInfo } from "../services/api";
import { formatDateTime } from "../utils/formatters";

function AboutPage() {
  const [modelInfo, setModelInfo] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchModelInfo()
      .then((data) => {
        if (!cancelled) setModelInfo(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Model metadata unavailable.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>About the NER Landslide Risk Monitoring System</h2>
            <span className="panel-subtitle">
              Decision-support and research prototype for North-East India
            </span>
          </div>
        </div>

        <p className="about-lead">
          North-East India experiences intense monsoon rainfall, steep Himalayan
          and Purvanchal hill slopes, and seismic vulnerability. This platform
          integrates a centralized PostgreSQL sensor store, a RESTful FastAPI
          backend, a Scikit-learn machine learning pipeline, and a React
          analytics dashboard to support academic research and risk monitoring.
        </p>

        <div className="about-cards">
          <div className="about-card">
            <Layers size={20} />
            <h3>React + Vite Frontend</h3>
            <p>
              Interactive React Router views, Recharts time-series analytics,
              and Leaflet station mapping communicating strictly over FastAPI
              REST endpoints.
            </p>
          </div>
          <div className="about-card">
            <Database size={20} />
            <h3>FastAPI + PostgreSQL</h3>
            <p>
              Modular routers, Pydantic validation, parameterized `psycopg`
              queries across `stations`, `sensor_readings`, `predictions`, and
              `alerts`.
            </p>
          </div>
          <div className="about-card">
            <Cpu size={20} />
            <h3>Scikit-learn ML Pipeline</h3>
            <p>
              Compares Logistic Regression, Decision Tree, and Random Forest
              with grouped/leakage-free splitting and High-Risk Recall
              prioritization.
            </p>
          </div>
          <div className="about-card">
            <ShieldAlert size={20} />
            <h3>Research Prototype Scope</h3>
            <p>
              Outputs are decision-support guidance only—never a substitute for
              validated geological field surveys or official NDMA/IMD emergency
              bulletins.
            </p>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>ML Model Evaluation &amp; Data Provenance</h2>
            <span className="panel-subtitle">
              Live metadata loaded from FastAPI GET /model-info
            </span>
          </div>
        </div>

        {error ? (
          <div className="inline-error">{error}</div>
        ) : !modelInfo ? (
          <div className="state-box">Loading ML model evaluation report...</div>
        ) : (
          <div className="page-stack">
            <div className="notice-banner">
              <strong>Data Disclaimer:</strong> {modelInfo.disclaimer}
            </div>

            <div className="meta-strip">
              <span>
                Selected Model: <strong>{modelInfo.selected_model}</strong>
              </span>
              <span>
                Version: <code>{modelInfo.model_version}</code>
              </span>
              <span>
                Split: <code>{modelInfo.split_strategy}</code> (
                {modelInfo.train_rows} train / {modelInfo.test_rows} test)
              </span>
              <span>Trained: {formatDateTime(modelInfo.trained_at)}</span>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Accuracy</th>
                    <th>Macro Precision</th>
                    <th>Macro Recall</th>
                    <th>Macro F1</th>
                    <th>High-Risk Recall</th>
                    <th>Selection Score</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(modelInfo.evaluation || {}).map(
                    ([name, metrics]) => (
                      <tr key={name}>
                        <td>
                          <strong>{name}</strong>{" "}
                          {name === modelInfo.selected_model && (
                            <span className="risk-badge badge-low">Selected</span>
                          )}
                        </td>
                        <td>{(metrics.accuracy * 100).toFixed(2)}%</td>
                        <td>{(metrics.precision_macro * 100).toFixed(2)}%</td>
                        <td>{(metrics.recall_macro * 100).toFixed(2)}%</td>
                        <td>{(metrics.f1_macro * 100).toFixed(2)}%</td>
                        <td>
                          <strong>
                            {(metrics.high_risk_recall * 100).toFixed(2)}%
                          </strong>
                        </td>
                        <td>{metrics.selection_score}</td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AboutPage;
