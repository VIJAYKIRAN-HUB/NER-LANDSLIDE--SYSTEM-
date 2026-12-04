function RiskCard({ title, value, description, accent = "default" }) {
  return (
    <div className={`card card-${accent}`}>
      <p className="card-title">{title}</p>
      <h2 className="card-value">{value}</h2>
      <span className="card-desc">{description}</span>
    </div>
  );
}

export default RiskCard;
