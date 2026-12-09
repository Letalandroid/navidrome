export const isWrappedActive = (date = new Date()) =>
  date.getMonth() === 11 && date.getDate() >= 1 && date.getDate() <= 15
