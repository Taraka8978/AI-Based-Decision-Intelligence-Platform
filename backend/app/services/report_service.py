import os
import io
import pandas as pd
from typing import Dict, Any, List
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

class ReportService:
    @staticmethod
    def generate_pdf_report(
        dataset_name: str,
        quality_summary: Dict[str, Any],
        eda_summary: Dict[str, Any],
        insights: Dict[str, Any],
        recommendations: List[Dict[str, Any]]
    ) -> io.BytesIO:
        """Generates a professional PDF report containing EDA, Quality, and AI Insights."""
        buffer = io.BytesIO()
        
        # Page settings: 0.75-inch margins (54 points)
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=54,
            leftMargin=54,
            topMargin=54,
            bottomMargin=54
        )
        
        styles = getSampleStyleSheet()
        
        # Custom styles for clean, corporate feel
        title_style = ParagraphStyle(
            'DocTitle',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=24,
            leading=28,
            textColor=colors.HexColor('#1E3A8A'), # Deep Blue
            spaceAfter=15
        )
        
        h1_style = ParagraphStyle(
            'DocH1',
            parent=styles['Heading2'],
            fontName='Helvetica-Bold',
            fontSize=16,
            leading=20,
            textColor=colors.HexColor('#0F172A'), # Slate Gray
            spaceBefore=15,
            spaceAfter=8,
            keepWithNext=True
        )

        h2_style = ParagraphStyle(
            'DocH2',
            parent=styles['Heading3'],
            fontName='Helvetica-Bold',
            fontSize=12,
            leading=15,
            textColor=colors.HexColor('#2563EB'), # Accent Blue
            spaceBefore=10,
            spaceAfter=5,
            keepWithNext=True
        )

        body_style = ParagraphStyle(
            'DocBody',
            parent=styles['BodyText'],
            fontName='Helvetica',
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#334155'), # Muted Slate
            spaceAfter=6
        )

        bullet_style = ParagraphStyle(
            'DocBullet',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#334155'),
            leftIndent=15,
            firstLineIndent=-10,
            spaceAfter=4
        )

        story = []
        
        # --- TITLE PAGE ---
        story.append(Spacer(1, 40))
        story.append(Paragraph("Executive Decision Intelligence Report", title_style))
        story.append(Paragraph(f"Dataset Analysis: <b>{dataset_name}</b>", body_style))
        story.append(Paragraph("Generated automatically by the AI Decision Intelligence Platform.", body_style))
        story.append(Spacer(1, 20))
        
        # --- DATASET OVERVIEW & QUALITY ---
        story.append(Paragraph("1. Dataset Quality Summary", h1_style))
        
        q_sum = quality_summary.get("summary", {})
        quality_data = [
            [Paragraph("<b>Metric</b>", body_style), Paragraph("<b>Value</b>", body_style)],
            [Paragraph("Total Records (Rows)", body_style), Paragraph(str(q_sum.get("total_rows", 0)), body_style)],
            [Paragraph("Total Fields (Columns)", body_style), Paragraph(str(q_sum.get("total_columns", 0)), body_style)],
            [Paragraph("Missing Cells Count", body_style), Paragraph(str(q_sum.get("overall_missing_cells", 0)), body_style)],
            [Paragraph("Missing Cells Percentage", body_style), Paragraph(f"{q_sum.get('overall_missing_percentage', 0)}%", body_style)],
            [Paragraph("Duplicate Records Count", body_style), Paragraph(str(q_sum.get("duplicate_rows", 0)), body_style)],
            [Paragraph("Duplicate Records Percentage", body_style), Paragraph(f"{q_sum.get('duplicate_percentage', 0)}%", body_style)]
        ]
        
        t_quality = Table(quality_data, colWidths=[200, 150])
        t_quality.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (1,0), colors.HexColor('#F1F5F9')),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')]),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ]))
        story.append(t_quality)
        story.append(Spacer(1, 15))
        
        # --- EDA SUMMARY ---
        story.append(Paragraph("2. Exploratory Data Analysis & Statistics", h1_style))
        story.append(Paragraph("Below are the summary statistics for the primary numerical columns in the dataset:", body_style))
        
        stats = eda_summary.get("statistics", {})
        stats_table_data = [[
            Paragraph("<b>Column</b>", body_style), 
            Paragraph("<b>Mean</b>", body_style), 
            Paragraph("<b>Median</b>", body_style), 
            Paragraph("<b>Min</b>", body_style), 
            Paragraph("<b>Max</b>", body_style), 
            Paragraph("<b>Std Dev</b>", body_style)
        ]]
        
        has_numeric = False
        for col, col_stats in stats.items():
            if "mean" in col_stats:
                has_numeric = True
                stats_table_data.append([
                    Paragraph(f"<b>{col}</b>", body_style),
                    Paragraph(f"{col_stats.get('mean', 0):.2f}", body_style),
                    Paragraph(f"{col_stats.get('median', 0):.2f}", body_style),
                    Paragraph(f"{col_stats.get('min', 0):.2f}", body_style),
                    Paragraph(f"{col_stats.get('max', 0):.2f}", body_style),
                    Paragraph(f"{col_stats.get('std', 0):.2f}", body_style),
                ])
                
        if has_numeric:
            t_stats = Table(stats_table_data, colWidths=[110, 70, 70, 60, 60, 80])
            t_stats.setStyle(TableStyle([
                ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F1F5F9')),
                ('ALIGN', (0,0), (-1,-1), 'LEFT'),
                ('BOTTOMPADDING', (0,0), (-1,-1), 4),
                ('TOPPADDING', (0,0), (-1,-1), 4),
                ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
            ]))
            story.append(t_stats)
        else:
            story.append(Paragraph("No numerical columns found to analyze.", body_style))
            
        story.append(Spacer(1, 15))
        
        # --- AI INSIGHTS ---
        story.append(Paragraph("3. AI Generated Data Insights", h1_style))
        
        story.append(Paragraph("<b>Key Findings:</b>", h2_style))
        for finding in insights.get("key_findings", []):
            story.append(Paragraph(f"• {finding}", bullet_style))
            
        story.append(Paragraph("<b>Opportunities Identified:</b>", h2_style))
        for opp in insights.get("opportunities", []):
            story.append(Paragraph(f"• {opp}", bullet_style))
            
        story.append(Paragraph("<b>Risks Warning:</b>", h2_style))
        for risk in insights.get("risks", []):
            story.append(Paragraph(f"• {risk}", bullet_style))
            
        story.append(Paragraph("<b>Business Observations:</b>", h2_style))
        story.append(Paragraph(insights.get("business_observations", "N/A"), body_style))
        story.append(Spacer(1, 15))
        
        # --- RECOMMENDATIONS ---
        story.append(Paragraph("4. Strategic Business Recommendations", h1_style))
        
        recs_data = [[
            Paragraph("<b>Recommendation</b>", body_style),
            Paragraph("<b>Rationale / Data Evidence</b>", body_style),
            Paragraph("<b>Impact</b>", body_style)
        ]]
        for rec in recommendations:
            recs_data.append([
                Paragraph(f"<b>{rec.get('recommendation', '')}</b>", body_style),
                Paragraph(rec.get('rationale', ''), body_style),
                Paragraph(rec.get('impact', ''), body_style)
            ])
            
        t_recs = Table(recs_data, colWidths=[140, 240, 70])
        t_recs.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F1F5F9')),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
            ('TOPPADDING', (0,0), (-1,-1), 8),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ]))
        story.append(t_recs)
        
        doc.build(story)
        buffer.seek(0)
        return buffer

    @staticmethod
    def generate_excel_export(df: pd.DataFrame) -> io.BytesIO:
        """Exports the cleaned dataset to a standard XLSX file in memory."""
        buffer = io.BytesIO()
        with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Cleaned Data')
        buffer.seek(0)
        return buffer
