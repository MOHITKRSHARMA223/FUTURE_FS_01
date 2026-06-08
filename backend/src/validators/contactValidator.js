const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateContactPayload = ({ name, email, message }) => {
  if (!name || !email || !message) {
    return "Name, email, and message are required.";
  }

  if (name.trim().length < 2) {
    return "Name must be at least 2 characters long.";
  }

  if (!emailRegex.test(email)) {
    return "Please enter a valid email address.";
  }

  if (message.trim().length < 10) {
    return "Message must be at least 10 characters long.";
  }

  return "";
};
