/** Consistent 500 JSON without leaking internal exception details. */
const sendServerError = (res, message = "Something went wrong") => {
  return res.status(500).json({
    status: "error",
    statusCode: 500,
    message,
  });
};

module.exports = {
  sendServerError,
};
