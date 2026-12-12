import React, { createContext, useContext } from 'react';

const Ctx = createContext(0);
export const UnreadProvider = ({ value, children }: { value: number; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
/** Unread inbox items, from the /sync badge. */
export const useUnread = () => useContext(Ctx);
