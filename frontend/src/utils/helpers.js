export const formatPetAge = (totalMonths) => {
  if (totalMonths === null || totalMonths === undefined || totalMonths === '') {
    return 'Вік невідомий';
  }

  const numMonths = parseInt(totalMonths, 10);
  if (isNaN(numMonths)) return 'Вік невідомий';

  if (numMonths === 0) return 'Менше місяця';

  const years = Math.floor(numMonths / 12);
  const months = numMonths % 12;

  let res = [];

  if (years > 0) {
    let yearStr = 'років';
    if (years === 1 || (years > 20 && years % 10 === 1)) {
      yearStr = 'рік';
    } else if ((years >= 2 && years <= 4) || (years > 20 && years % 10 >= 2 && years % 10 <= 4)) {
      yearStr = 'роки';
    }
    res.push(`${years} ${yearStr}`);
  }

  if (months > 0) {
    let monthStr = 'місяців';
    if (months === 1) monthStr = 'місяць';
    else if (months >= 2 && months <= 4) monthStr = 'місяці';
    res.push(`${months} ${monthStr}`);
  }

  return res.join(' ');
};
