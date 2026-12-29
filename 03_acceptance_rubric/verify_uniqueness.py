import json
from pathlib import Path
root = Path(__file__).resolve().parent.parent
s = json.loads((root / "scenario_identity.json").read_text(encoding="utf-8"))
assert s["problem_id"] == "#00343"
assert s["order_id"] == 8625
assert s["scenario"] == "房产中介"
assert s["product_name"] == "浦江汇 · 高端置业云图 (RiverHaus Pro)"
assert "房产中介" in (root / "01_task_and_materials" / "brief.md").read_text(encoding="utf-8")
print("uniqueness check PASS")
