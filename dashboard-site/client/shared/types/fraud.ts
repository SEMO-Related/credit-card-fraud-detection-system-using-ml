
export type Part4ModelType = 'rf_gan' | 'dqn'

export interface Part4TransactionPayload {
  V1: number; V2: number; V3: number; V4: number; V5: number; V6: number; V7: number;
  V8: number; V9: number; V10: number; V11: number; V12: number; V13: number; V14: number;
  V15: number; V16: number; V17: number; V18: number; V19: number; V20: number; V21: number;
  V22: number; V23: number; V24: number; V25: number; V26: number; V27: number; V28: number;
  Amount: number;
  model_type: Part4ModelType;
}

export interface RfGanPredictionResponse {
  model: 'GAN + Random Forest';
  is_fraud: boolean;
  prediction: 0 | 1;
  fraud_probability: number;
}

export interface DqnPredictionResponse {
  model: 'DQN Fraud Agent';
  is_fraud: boolean;
  prediction: 0 | 1;
  q_approve: number;
  q_block: number;
  margin_score: number;
  threshold_margin: number;
}

export type Part4PredictionResponse = RfGanPredictionResponse | DqnPredictionResponse