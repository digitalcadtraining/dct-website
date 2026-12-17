const IST_OFFSET = 330 * 60 * 1000;
function monthBounds(month) {
  if (typeof month !== "string" || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) return null;
  const [year, number] = month.split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, number - 1, 1) - IST_OFFSET),
    end: new Date(Date.UTC(year, number, 1) - IST_OFFSET),
  };
}
module.exports = { monthBounds };
