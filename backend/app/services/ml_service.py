import os
import pickle
import pandas as pd
import numpy as np
from typing import Dict, Any, List, Tuple
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from xgboost import XGBRegressor, XGBClassifier
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score, accuracy_score, precision_score, recall_score, f1_score

class MLService:
    @staticmethod
    def preprocess_data(
        df: pd.DataFrame, 
        target_column: str, 
        feature_columns: List[str],
        model_type: str
    ) -> Tuple[np.ndarray, np.ndarray, List[str], Any, Any, Any]:
        """Preprocesses dataset: handles missing values, encodes categories, and scales features."""
        # Work on copy
        df_clean = df[[target_column] + feature_columns].copy()
        
        # Drop rows where target is missing
        df_clean = df_clean.dropna(subset=[target_column])
        
        X = df_clean[feature_columns]
        y = df_clean[target_column]
        
        # In case target is categorical, encode it for classification
        target_encoder = None
        if model_type == 'classification' and not pd.api.types.is_numeric_dtype(y.dtype):
            target_encoder = LabelEncoder()
            y = target_encoder.fit_transform(y.astype(str))
        
        # Identify numeric vs categorical features
        numeric_features = [col for col in feature_columns if pd.api.types.is_numeric_dtype(X[col].dtype)]
        categorical_features = [col for col in feature_columns if col not in numeric_features]
        
        # Preprocess features
        # 1. Impute missing values
        num_imputer = SimpleImputer(strategy='median')
        cat_imputer = SimpleImputer(strategy='most_frequent')
        
        X_num = pd.DataFrame()
        X_cat = pd.DataFrame()
        
        if numeric_features:
            X_num = pd.DataFrame(num_imputer.fit_transform(X[numeric_features]), columns=numeric_features, index=X.index)
            # Scale numeric features
            scaler = StandardScaler()
            X_num = pd.DataFrame(scaler.fit_transform(X_num), columns=numeric_features, index=X.index)
        else:
            scaler = None
            
        # 2. Encode categorical features
        cat_encoders = {}
        if categorical_features:
            X_cat_imputed = cat_imputer.fit_transform(X[categorical_features])
            X_cat = pd.DataFrame(X_cat_imputed, columns=categorical_features, index=X.index)
            for col in categorical_features:
                le = LabelEncoder()
                X_cat[col] = le.fit_transform(X_cat[col].astype(str))
                cat_encoders[col] = le
                
        # Re-assemble X
        X_processed = pd.concat([X_num, X_cat], axis=1)[feature_columns]
        
        # Return processed arrays, features list, and encoders/scalers for future predictions
        return (
            X_processed.values, 
            y.values, 
            feature_columns,
            {
                "num_imputer": num_imputer if numeric_features else None,
                "cat_imputer": cat_imputer if categorical_features else None,
                "scaler": scaler,
                "cat_encoders": cat_encoders,
                "target_encoder": target_encoder
            }
        )

    @staticmethod
    def train_model(
        X: np.ndarray,
        y: np.ndarray,
        model_type: str,
        algorithm: str
    ) -> Tuple[Any, Dict[str, float], Dict[str, Any]]:
        """Trains the specified regression or classification model and evaluates performance."""
        # Train-test split
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
        
        # Initialize model
        if model_type == 'regression':
            if algorithm == 'linear':
                model = LinearRegression()
            elif algorithm == 'random_forest':
                model = RandomForestRegressor(n_estimators=100, random_state=42)
            elif algorithm == 'xgboost':
                model = XGBRegressor(n_estimators=100, random_state=42)
            else:
                model = LinearRegression()
                
            # Fit
            model.fit(X_train, y_train)
            
            # Predict
            y_pred = model.predict(X_test)
            
            # Metrics
            rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
            mae = float(mean_absolute_error(y_test, y_pred))
            r2 = float(r2_score(y_test, y_pred))
            
            metrics = {
                "RMSE": rmse,
                "MAE": mae,
                "R2": r2,  # Acts as accuracy for regression charts
                "accuracy": max(0.0, min(1.0, r2)) # Bound to [0,1] for display simplicity
            }
            
            # Prediction chart data (Actual vs Predicted, capped at 100 points for frontend rendering)
            chart_len = min(100, len(y_test))
            chart_data = [
                {"index": i, "actual": float(y_test[i]), "predicted": float(y_pred[i])}
                for i in range(chart_len)
            ]
            
        else:  # classification
            # Convert class outputs to int
            y_train = y_train.astype(int)
            y_test = y_test.astype(int)
            
            # Handle binary vs multiclass
            num_classes = len(np.unique(y))
            
            if algorithm == 'linear':
                model = LogisticRegression(max_iter=1000, random_state=42)
            elif algorithm == 'random_forest':
                model = RandomForestClassifier(n_estimators=100, random_state=42)
            elif algorithm == 'xgboost':
                model = XGBClassifier(n_estimators=100, random_state=42)
            else:
                model = LogisticRegression(max_iter=1000, random_state=42)
                
            # Fit
            model.fit(X_train, y_train)
            
            # Predict
            y_pred = model.predict(X_test)
            
            # Metrics
            avg_method = 'binary' if num_classes <= 2 else 'weighted'
            acc = float(accuracy_score(y_test, y_pred))
            prec = float(precision_score(y_test, y_pred, average=avg_method, zero_division=0))
            rec = float(recall_score(y_test, y_pred, average=avg_method, zero_division=0))
            f1 = float(f1_score(y_test, y_pred, average=avg_method, zero_division=0))
            
            metrics = {
                "accuracy": acc,
                "precision": prec,
                "recall": rec,
                "f1_score": f1
            }
            
            # Prediction breakdown chart (Actual counts vs predicted counts per class)
            classes, actual_counts = np.unique(y_test, return_counts=True)
            _, pred_counts = np.unique(y_pred, return_counts=True)
            
            pred_count_map = {c: count for c, count in zip(_, pred_counts)}
            
            chart_data = [
                {
                    "class": str(c), 
                    "actual": int(actual_counts[i]), 
                    "predicted": int(pred_count_map.get(c, 0))
                }
                for i, c in enumerate(classes)
            ]
            
        return model, metrics, {"chart_data": chart_data}

    @staticmethod
    def save_model_artifact(
        model: Any, 
        preprocessors: Dict[str, Any], 
        features: List[str],
        target: str,
        model_type: str,
        metrics: Dict[str, float],
        file_path: str
    ) -> None:
        """Serializes and saves the model, preprocessors, and metadata to disk."""
        os.makedirs(os.path.dirname(file_path), exist_ok=True)
        payload = {
            "model": model,
            "preprocessors": preprocessors,
            "features": features,
            "target": target,
            "model_type": model_type,
            "metrics": metrics
        }
        with open(file_path, 'wb') as f:
            pickle.dump(payload, f)

    @staticmethod
    def load_model_artifact(file_path: str) -> Dict[str, Any]:
        """Loads a trained model artifact from disk."""
        with open(file_path, 'rb') as f:
            return pickle.load(f)

    @staticmethod
    def make_predictions(model_payload: Dict[str, Any], df_to_predict: pd.DataFrame) -> np.ndarray:
        """Preprocesses new data and runs predictions using the loaded model payload."""
        model = model_payload["model"]
        preprocessors = model_payload["preprocessors"]
        features = model_payload["features"]
        model_type = model_payload["model_type"]
        
        # Select features
        X = df_to_predict[features].copy()
        
        # Align preprocessing
        # 1. Impute numeric features
        numeric_features = [col for col in features if pd.api.types.is_numeric_dtype(X[col].dtype)]
        categorical_features = [col for col in features if col not in numeric_features]
        
        X_num = pd.DataFrame()
        X_cat = pd.DataFrame()
        
        if numeric_features and preprocessors["num_imputer"]:
            X_num = pd.DataFrame(
                preprocessors["num_imputer"].transform(X[numeric_features]),
                columns=numeric_features,
                index=X.index
            )
            if preprocessors["scaler"]:
                X_num = pd.DataFrame(
                    preprocessors["scaler"].transform(X_num),
                    columns=numeric_features,
                    index=X.index
                )
                
        # 2. Impute and encode categorical features
        if categorical_features and preprocessors["cat_imputer"]:
            X_cat_imputed = preprocessors["cat_imputer"].transform(X[categorical_features])
            X_cat = pd.DataFrame(X_cat_imputed, columns=categorical_features, index=X.index)
            for col in categorical_features:
                le = preprocessors["cat_encoders"].get(col)
                if le:
                    # Handle unseen categories gracefully
                    # Map categories, using a default value for unseen items
                    mapping = dict(zip(le.classes_, le.transform(le.classes_)))
                    X_cat[col] = X_cat[col].astype(str).map(mapping).fillna(-1).astype(int)
                    
        # Re-assemble X
        X_processed = pd.concat([X_num, X_cat], axis=1)[features]
        
        # Predict
        preds = model.predict(X_processed.values)
        
        # Decode target if applicable
        if model_type == 'classification' and preprocessors["target_encoder"]:
            preds = preprocessors["target_encoder"].inverse_transform(preds)
            
        return preds
