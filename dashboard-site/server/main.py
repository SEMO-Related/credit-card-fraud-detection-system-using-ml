from contextlib import asynccontextmanager
from typing import Literal
import joblib
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

FEATURE_COLS = [f"V{i}" for i in range(1, 29)] + ["Amount"]
models = {}

class DQN(nn.Module):
    def __init__(self, state_dim: int = 27, action_dim: int = 2):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(state_dim, 64),
            nn.ReLU(),
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, action_dim),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load frozen artifacts once on startup
    models["rf_gan"] = joblib.load("artifacts/fraud_rf_gan_pipeline.joblib")

    dqn_bundle = torch.load("artifacts/fraud_dqn_bundle.pt", map_location="cpu", weights_only=False)
    dqn_net = DQN(state_dim=27, action_dim=2)
    dqn_net.load_state_dict(dqn_bundle["state_dict"])
    dqn_net.eval()
    models["dqn"] = {
        "preprocessor": dqn_bundle["preprocessor"],
        "net": dqn_net,
        "margin": dqn_bundle["margin"],
    }
    yield
    models.clear()

app = FastAPI(lifespan=lifespan)

class TransactionRequest(BaseModel):
    V1: float; V2: float; V3: float; V4: float; V5: float; V6: float; V7: float
    V8: float; V9: float; V10: float; V11: float; V12: float; V13: float; V14: float
    V15: float; V16: float; V17: float; V18: float; V19: float; V20: float; V21: float
    V22: float; V23: float; V24: float; V25: float; V26: float; V27: float; V28: float
    Amount: float = Field(..., ge=0)
    model_type: Literal["rf_gan", "dqn"] = "rf_gan"

FEATURE_COLS = [f"V{i}" for i in range(1, 29)] + ["Amount"]

class BatchTransactionRequest(BaseModel):
    transactions: list[list[float]] = Field(..., min_length=1)
    model_type: Literal["rf_gan", "dqn"] = "rf_gan"

class PredictionItem(BaseModel):
    isFraud: bool
    confidence: float

class BatchPredictionResponse(BaseModel):
    predictions: list[PredictionItem]

@app.post("/predict/part4", response_model=BatchPredictionResponse)
def predict_fraud_batch(payload: BatchTransactionRequest):
    matrix = np.asarray(payload.transactions, dtype=np.float64)

    # Guard against accidental 30-column rows (e.g., if Time wasn't sliced)
    if matrix.ndim != 2 or matrix.shape[1] not in (29, 30):
        raise HTTPException(
            status_code=422,
            detail=f"Expected 29 features [V1..V28, Amount] per row, got shape {matrix.shape}",
        )
    if matrix.shape[1] == 30:
        matrix = matrix[:, 1:]

    df = pd.DataFrame(matrix, columns=FEATURE_COLS)

    if payload.model_type == "rf_gan":
        pipeline = models["rf_gan"]
        preds = pipeline.predict(df)
        probs = pipeline.predict_proba(df)[:, 1]  # Fraud probability in [0, 1]

        return {
            "predictions": [
                {
                    "isFraud": bool(p == 1),
                    # Match your Nuxt frontend's 0–100 confidence scale
                    "confidence": round(float(prob if p == 1 else (1.0 - prob)) * 100, 2),
                }
                for p, prob in zip(preds, probs)
            ]
        }

    # DQN batch path
    dqn_obj = models["dqn"]
    x_27 = dqn_obj["preprocessor"].transform(df)
    with torch.no_grad():
        q_vals = dqn_obj["net"](torch.tensor(x_27, dtype=torch.float32))
        margins = (q_vals[:, 1] - q_vals[:, 0]).numpy()
        # Sigmoid over (margin - threshold) maps decision certainty cleanly to 0–100
        probs = 1.0 / (1.0 + np.exp(-(margins - dqn_obj["margin"])))

    return {
        "predictions": [
            {
                "isFraud": bool(m > dqn_obj["margin"]),
                "confidence": round(float(prob if m > dqn_obj["margin"] else (1.0 - prob)) * 100, 2),
            }
            for m, prob in zip(margins, probs)
        ]
    }