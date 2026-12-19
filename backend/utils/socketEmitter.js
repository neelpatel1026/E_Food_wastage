let ioInstance = null;

export const setIO = (io) => {
  ioInstance = io;
};

export const getIO = () => ioInstance;

export const emitToAdmins = (event, payload) => {
  if (ioInstance) {
    ioInstance.to("admins").emit(event, payload);
  }
};
