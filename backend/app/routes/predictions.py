import os
import json
import pandas as pd
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas, auth
from app.config import settings
from app.services.data_service import DataService
from app.services.ml_service import MLService

router = APIRouter(prefix="/predictions", tags=["Predictive Analytics"])

# Extend PredictRequest schema locally to include dataset_id
class PredictTrainRequest(schemas.PredictRequest):
    dataset_id: int

@router.post("/train", status_code=status.HTTP_201_CREATED)
def train_model(
    payload: PredictTrainRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Trains a machine learning model on a dataset target and predictor features."""
    dataset = db.query(models.Dataset).filter(models.Dataset.id == payload.dataset_id, models.Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    try:
        df = DataService.load_dataset(dataset.file_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load dataset: {str(e)}")

    # Validations
    if payload.target_column not in df.columns:
        raise HTTPException(status_code=400, detail=f"Target column '{payload.target_column}' not found in dataset.")
        
    for feat in payload.features:
        if feat not in df.columns:
            raise HTTPException(status_code=400, detail=f"Feature column '{feat}' not found in dataset.")

    # Preprocess
    try:
        X, y, features, preprocessors = MLService.preprocess_data(
            df=df,
            target_column=payload.target_column,
            feature_columns=payload.features,
            model_type=payload.model_type
        )
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Preprocessing failed: {str(e)}")

    if len(X) < 10:
        raise HTTPException(status_code=400, detail="Insufficient rows left after removing missing values (minimum 10 rows required to train).")

    # Train
    try:
        model, metrics, chart_info = MLService.train_model(
            X=X,
            y=y,
            model_type=payload.model_type,
            algorithm=payload.algorithm
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Training error: {str(e)}")

    # Save artifact
    model_dir = os.path.join(settings.STORAGE_DIR, "..", "models")
    os.makedirs(model_dir, exist_ok=True)
    model_filename = f"model_{int(pd.Timestamp.now().timestamp())}_{payload.algorithm}.pkl"
    model_path = os.path.join(model_dir, model_filename)
    
    try:
        MLService.save_model_artifact(
            model=model,
            preprocessors=preprocessors,
            features=features,
            target=payload.target_column,
            model_type=payload.model_type,
            metrics=metrics,
            file_path=model_path
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to serialize model: {str(e)}")

    # Database entry
    model_name = f"{payload.algorithm.replace('_', ' ').title()} ({payload.model_type.title()})"
    new_model = models.MLModel(
        user_id=current_user.id,
        dataset_id=payload.dataset_id,
        name=model_name,
        target_column=payload.target_column,
        features_json=json.dumps(payload.features),
        model_type=payload.model_type,
        algorithm=payload.algorithm,
        metrics_json=json.dumps(metrics),
        file_path=model_path
    )
    
    db.add(new_model)
    db.commit()
    db.refresh(new_model)

    return {
        "model_id": new_model.id,
        "name": new_model.name,
        "metrics": metrics,
        "chart_data": chart_info.get("chart_data", [])
    }

@router.get("/", response_model=List[schemas.MLModelResponse])
def list_models(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Lists trained machine learning models for the user."""
    query = db.query(models.MLModel).filter(models.MLModel.user_id == current_user.id)
    if dataset_id is not None:
        query = query.filter(models.MLModel.dataset_id == dataset_id)
        
    models_list = query.order_by(models.MLModel.created_at.desc()).all()
    
    result = []
    for m in models_list:
        result.append({
            "id": m.id,
            "name": m.name,
            "target_column": m.target_column,
            "features": json.loads(m.features_json),
            "model_type": m.model_type,
            "algorithm": m.algorithm,
            "metrics": json.loads(m.metrics_json),
            "created_at": m.created_at
        })
    return result

@router.get("/{id}")
def get_model(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Retrieves metadata of a specific trained model."""
    model_record = db.query(models.MLModel).filter(models.MLModel.id == id, models.MLModel.user_id == current_user.id).first()
    if not model_record:
        raise HTTPException(status_code=404, detail="Model not found.")
        
    return {
        "id": model_record.id,
        "name": model_record.name,
        "dataset_id": model_record.dataset_id,
        "target_column": model_record.target_column,
        "features": json.loads(model_record.features_json),
        "model_type": model_record.model_type,
        "algorithm": model_record.algorithm,
        "metrics": json.loads(model_record.metrics_json),
        "created_at": model_record.created_at
    }

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_model(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Deletes a trained model and its file on disk."""
    model_record = db.query(models.MLModel).filter(models.MLModel.id == id, models.MLModel.user_id == current_user.id).first()
    if not model_record:
        raise HTTPException(status_code=404, detail="Model not found.")
        
    # Remove file
    if os.path.exists(model_record.file_path):
        try:
            os.remove(model_record.file_path)
        except Exception:
            pass
            
    db.delete(model_record)
    db.commit()

@router.post("/{id}/predict")
def predict_model(
    id: int,
    data: List[Dict[str, Any]],
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Executes predictions on new records using the specified trained model."""
    model_record = db.query(models.MLModel).filter(models.MLModel.id == id, models.MLModel.user_id == current_user.id).first()
    if not model_record:
        raise HTTPException(status_code=404, detail="Model not found.")
        
    if not os.path.exists(model_record.file_path):
        raise HTTPException(status_code=404, detail="Model artifact file is missing from disk storage.")

    try:
        model_payload = MLService.load_model_artifact(model_record.file_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load model file: {str(e)}")

    try:
        df_predict = pd.DataFrame(data)
        # Check that required features are present
        features = model_payload["features"]
        for feat in features:
            if feat not in df_predict.columns:
                raise HTTPException(status_code=400, detail=f"Input record is missing required feature column '{feat}'.")
                
        preds = MLService.make_predictions(model_payload, df_predict)
        
        # Format predictions into standard JSON types
        formatted_preds = []
        for p in preds:
            if isinstance(p, (np.integer, int)):
                formatted_preds.append(int(p))
            elif isinstance(p, (np.floating, float)):
                formatted_preds.append(float(p))
            else:
                formatted_preds.append(str(p))
                
        return {"predictions": formatted_preds}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction execution failed: {str(e)}")
