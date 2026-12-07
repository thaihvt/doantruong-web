import AutoSubmitSelect from "./AutoSubmitSelect";

export function SchoolYearPicker({ years, value, name = "nam" }: { years: { id: number; fromYear: number; toYear: number }[]; value?: number; name?: string }) {
  return (
    <div>
      <label className="label">Năm học</label>
      <AutoSubmitSelect name={name} defaultValue={value ?? ""} className="input w-44">
        {years.map((y) => <option key={y.id} value={y.id}>{y.fromYear} - {y.toYear}</option>)}
      </AutoSubmitSelect>
    </div>
  );
}
