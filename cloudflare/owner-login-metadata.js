export const ownerLoginMetadataEnabled=env=>env.GM_OWNER_LOGIN_METADATA==='1';
export async function recordOwnerLoginMetadata(db,userId,now){
 // Keep one successful password-login timestamp, never a history or a token.
 // A missing migration or metadata failure cannot make valid login fail.
 try {
  await db.prepare(`INSERT INTO owner_login_metadata(user_id,last_password_login_ms) VALUES (?,?)
    ON CONFLICT(user_id) DO UPDATE SET last_password_login_ms=excluded.last_password_login_ms
    WHERE excluded.last_password_login_ms>owner_login_metadata.last_password_login_ms`).bind(userId,now).run();
 } catch {
  console.warn('GM login metadata write unavailable');
 }
}
export async function readOwnerLoginMetadata(db,userId){
 try {
  const row=await db.prepare('SELECT last_password_login_ms AS lastLoginAt FROM owner_login_metadata WHERE user_id=?').bind(userId).first();
  if(!row)return {lastLoginState:'not-recorded',lastLoginAt:null};
  const value=row.lastLoginAt;
  if(Number.isSafeInteger(value)&&value>=0&&value<=8.64e15)return {lastLoginState:'recorded',lastLoginAt:value};
 } catch {}
 return {lastLoginState:'unavailable',lastLoginAt:null};
}
