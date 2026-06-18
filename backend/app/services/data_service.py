import os
import json
import pandas as pd
import numpy as np
from typing import Dict, Any, List, Tuple
from app import models

class DataService:
    @staticmethod
    def load_dataset(file_path: str) -> pd.DataFrame:
        """Load a dataset from disk, handling CSV, TSV, Excel, and JSON formats."""
        ext = os.path.splitext(file_path)[1].lower()
        if ext == '.csv':
            try:
                return pd.read_csv(file_path, encoding='utf-8')
            except UnicodeDecodeError:
                return pd.read_csv(file_path, encoding='latin-1')
        elif ext == '.tsv':
            try:
                return pd.read_csv(file_path, sep='\t', encoding='utf-8')
            except UnicodeDecodeError:
                return pd.read_csv(file_path, sep='\t', encoding='latin-1')
        elif ext in ['.xlsx', '.xls']:
            return pd.read_excel(file_path)
        elif ext == '.json':
            return pd.read_json(file_path)
        else:
            # Fallback to CSV for general or custom formats
            try:
                return pd.read_csv(file_path, encoding='utf-8')
            except UnicodeDecodeError:
                return pd.read_csv(file_path, encoding='latin-1')

    @staticmethod
    def get_column_types(df: pd.DataFrame) -> Dict[str, str]:
        """Classify dataframe columns into numerical, categorical, or datetime types."""
        types = {}
        for col in df.columns:
            # Check if it can be parsed as a datetime
            if df[col].dtype == 'object' or isinstance(df[col].dtype, pd.StringDtype):
                try:
                    # Sample some non-null values to avoid slow parser on huge columns
                    sample = df[col].dropna().head(100)
                    if len(sample) > 0 and pd.to_datetime(sample, errors='coerce').notna().all():
                        types[col] = 'datetime'
                        continue
                except (ValueError, TypeError):
                    pass
            
            if pd.api.types.is_numeric_dtype(df[col].dtype):
                types[col] = 'numeric'
            elif pd.api.types.is_datetime64_any_dtype(df[col].dtype):
                types[col] = 'datetime'
            else:
                types[col] = 'categorical'
        return types

    @staticmethod
    def assess_quality(df: pd.DataFrame) -> Dict[str, Any]:
        """Perform automated data quality checks including missing values, duplicates, and outliers."""
        total_rows = len(df)
        total_cols = len(df.columns)
        col_types = DataService.get_column_types(df)
        
        # 1. Missing Values Analysis
        missing_counts = df.isnull().sum().to_dict()
        missing_percentages = {col: round((count / total_rows) * 100, 2) if total_rows > 0 else 0 
                               for col, count in missing_counts.items()}
        total_missing = int(df.isnull().sum().sum())
        total_cells = total_rows * total_cols
        overall_missing_pct = round((total_missing / total_cells) * 100, 2) if total_cells > 0 else 0
        
        # Heatmap of missing values (sample max 50 rows for visualization efficiency)
        heatmap_df = df.isnull()
        if total_rows > 50:
            heatmap_df = heatmap_df.sample(50, random_state=42).sort_index()
        missing_heatmap = []
        for idx, row in heatmap_df.iterrows():
            row_dict = {"row_index": int(idx)}
            for col in df.columns:
                row_dict[col] = 1 if row[col] else 0
            missing_heatmap.append(row_dict)

        # 2. Duplicate rows analysis
        duplicate_count = int(df.duplicated().sum())
        duplicate_percentage = round((duplicate_count / total_rows) * 100, 2) if total_rows > 0 else 0

        # 3. Outlier Analysis (IQR and Z-score)
        outliers_summary = {}
        for col, col_type in col_types.items():
            if col_type == 'numeric':
                col_data = df[col].dropna()
                if len(col_data) < 3:
                    continue
                
                # IQR Method
                q1 = col_data.quantile(0.25)
                q3 = col_data.quantile(0.75)
                iqr = q3 - q1
                lower_bound = q1 - 1.5 * iqr
                upper_bound = q3 + 1.5 * iqr
                iqr_outliers = col_data[(col_data < lower_bound) | (col_data > upper_bound)]
                
                # Z-score Method (threshold of 3 standard deviations)
                mean = col_data.mean()
                std = col_data.std()
                if std > 0:
                    z_scores = (col_data - mean) / std
                    z_outliers = col_data[abs(z_scores) > 3]
                else:
                    z_outliers = pd.Series([], dtype=float)

                outliers_summary[col] = {
                    "iqr_count": len(iqr_outliers),
                    "iqr_percentage": round((len(iqr_outliers) / len(col_data)) * 100, 2) if len(col_data) > 0 else 0,
                    "z_score_count": len(z_outliers),
                    "z_score_percentage": round((len(z_outliers) / len(col_data)) * 100, 2) if len(col_data) > 0 else 0,
                }

        # Structure report
        return {
            "summary": {
                "total_rows": total_rows,
                "total_columns": total_cols,
                "overall_missing_cells": total_missing,
                "overall_missing_percentage": overall_missing_pct,
                "duplicate_rows": duplicate_count,
                "duplicate_percentage": duplicate_percentage
            },
            "columns": {
                col: {
                    "type": col_types[col],
                    "missing_count": missing_counts[col],
                    "missing_percentage": missing_percentages[col],
                    "outliers": outliers_summary.get(col, {"iqr_count": 0, "iqr_percentage": 0, "z_score_count": 0, "z_score_percentage": 0})
                } for col in df.columns
            },
            "missing_heatmap": missing_heatmap
        }

    @staticmethod
    def perform_eda(df: pd.DataFrame) -> Dict[str, Any]:
        """Perform automated exploratory data analysis on the dataframe."""
        col_types = DataService.get_column_types(df)
        total_rows = len(df)
        
        # 1. Statistical Summary
        stats_summary = {}
        for col, col_type in col_types.items():
            if col_type == 'numeric':
                col_data = df[col].dropna()
                if len(col_data) == 0:
                    continue
                stats_summary[col] = {
                    "mean": float(col_data.mean()),
                    "median": float(col_data.median()),
                    "min": float(col_data.min()),
                    "max": float(col_data.max()),
                    "std": float(col_data.std()) if len(col_data) > 1 else 0,
                    "variance": float(col_data.var()) if len(col_data) > 1 else 0,
                    "q1": float(col_data.quantile(0.25)),
                    "q3": float(col_data.quantile(0.75))
                }
            elif col_type == 'categorical':
                col_data = df[col].dropna()
                if len(col_data) == 0:
                    continue
                mode_val = col_data.mode()
                mode_str = str(mode_val.iloc[0]) if not mode_val.empty else "N/A"
                stats_summary[col] = {
                    "unique_values": int(col_data.nunique()),
                    "top_value": mode_str,
                    "top_frequency": int(col_data.value_counts().iloc[0]) if col_data.nunique() > 0 else 0
                }

        # 2. Correlation Matrix (numerical columns)
        numeric_cols = [col for col, col_type in col_types.items() if col_type == 'numeric']
        correlation_matrix = {}
        if len(numeric_cols) > 1:
            corr_df = df[numeric_cols].corr().fillna(0)
            correlation_matrix = {
                col: {other: float(corr_df.loc[col, other]) for other in numeric_cols}
                for col in numeric_cols
            }

        # 3. Distribution Data (Histograms for numeric, counts for categorical)
        distributions = {}
        for col in df.columns:
            col_data = df[col].dropna()
            if len(col_data) == 0:
                continue
            
            if col_types[col] == 'numeric':
                # Generate histogram bins
                counts, bin_edges = np.histogram(col_data, bins=10)
                distributions[col] = {
                    "type": "numeric",
                    "histogram": [
                        {"bin_start": float(bin_edges[i]), "bin_end": float(bin_edges[i+1]), "count": int(counts[i])}
                        for i in range(len(counts))
                    ]
                }
            elif col_types[col] == 'categorical':
                # Top 10 categories
                vc = col_data.value_counts().head(10)
                distributions[col] = {
                    "type": "categorical",
                    "frequencies": [
                        {"category": str(cat), "count": int(count), "percentage": round((count / total_rows) * 100, 2)}
                        for cat, count in vc.items()
                    ]
                }

        # 4. Trend/Time-Series Analysis (if datetime columns exist)
        trends = {}
        date_cols = [col for col, col_type in col_types.items() if col_type == 'datetime']
        if date_cols and numeric_cols:
            primary_date = date_cols[0]
            # Try parsing date column to standard datetime series
            temp_df = df.copy()
            temp_df[primary_date] = pd.to_datetime(temp_df[primary_date], errors='coerce')
            temp_df = temp_df.dropna(subset=[primary_date])
            
            if len(temp_df) > 0:
                # Group by Month/Year or Day depending on span
                date_min = temp_df[primary_date].min()
                date_max = temp_df[primary_date].max()
                delta_days = (date_max - date_min).days
                
                if delta_days > 365:
                    freq = 'M'  # Monthly
                elif delta_days > 30:
                    freq = 'W'  # Weekly
                else:
                    freq = 'D'  # Daily
                    
                temp_df.set_index(primary_date, inplace=True)
                # Group and aggregate numeric columns
                agg_dict = {col: 'mean' for col in numeric_cols}
                # Also track record counts
                temp_df['record_count'] = 1
                agg_dict['record_count'] = 'sum'
                
                trend_grouped = temp_df.resample(freq).agg(agg_dict).fillna(0)
                
                # Format for JSON
                trend_data = []
                for idx, row in trend_grouped.iterrows():
                    data_point = {"date": idx.strftime('%Y-%m-%d')}
                    for col in numeric_cols:
                        data_point[col] = float(row[col])
                    data_point["record_count"] = int(row["record_count"])
                    trend_data.append(data_point)
                    
                trends = {
                    "primary_date_column": primary_date,
                    "frequency": freq,
                    "data": trend_data
                }

        return {
            "statistics": stats_summary,
            "correlation": correlation_matrix,
            "distributions": distributions,
            "trends": trends
        }
