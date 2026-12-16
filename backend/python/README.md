# Python processing service

The Python package provides the specialized processing boundary for extraction,
OCR, NLP, and experimental classification.

Run locally:

```powershell
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
python -m pip install -e ".[dev]"
pytest
python -m privagate_processing.main
```
