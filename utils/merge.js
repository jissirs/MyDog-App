// หน้าที่ไฟล์: รวม object แบบ deep merge และจำกัดค่าสเตตัสให้อยู่ในช่วงที่ปลอดภัย

export const clampPercent = (value) => Math.min(100, Math.max(0, value));

const isPlainObject = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const mergeDeep = (base, patch) => {
  if (!isPlainObject(patch)) return patch;

  const result = { ...(isPlainObject(base) ? base : {}) };
  Object.keys(patch).forEach((key) => {
    const patchValue = patch[key];
    result[key] = isPlainObject(patchValue) && isPlainObject(base?.[key])
      ? mergeDeep(base[key], patchValue)
      : patchValue;
  });
  return result;
};
