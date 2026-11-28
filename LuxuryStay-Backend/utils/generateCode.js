
const generateCode = (prefix) => {
  if (!prefix || typeof prefix !== "string") {
    throw new Error("A valid code prefix is required.");
  }

  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  const randomNumber = Math.floor(
    100000 + Math.random() * 900000
  );

  return `${prefix.toUpperCase()}-${year}${month}${day}-${randomNumber}`;
};

module.exports = generateCode;
