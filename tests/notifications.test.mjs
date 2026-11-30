import test from "node:test";
import assert from "node:assert/strict";
import { notificationType, safeNotificationHref, notificationBadge, NOTIFICATION_INTERVAL } from "../lib/notifications/model.ts";
test("notification links allow only known internal content/anchor routes",()=>{
 for(const value of ["/board/1","/board/123#comment-456","/quarter/2026-q4#comment-99","/polls/new-land"])assert.equal(safeNotificationHref(value),true,value);
 for(const value of ["https://outside.invalid","//outside.invalid","javascript:alert(1)","/board/0","/board/-1","/quarter/2026-q9#comment-2","/access","/board/1?next=evil","/polls/a/../../access",null])assert.equal(safeNotificationHref(value),false,String(value));
});
test("notification types reject unknown events and badges compact counts without changing counts",()=>{
 for(const type of ["board_post","board_comment","presentation_comment","poll"])assert.equal(notificationType(type),type);
 for(const type of ["vote_result","admin",null,{},"board_post "])assert.throws(()=>notificationType(type));
 assert.equal(notificationBadge(0),"0");assert.equal(notificationBadge(99),"99");assert.equal(notificationBadge(100),"99+");assert.equal(NOTIFICATION_INTERVAL,300000);
});
