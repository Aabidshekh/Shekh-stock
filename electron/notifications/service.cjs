function createOwnerNotificationService(db, auth) {
  function getNotifications(token) {
    auth.requireOwner(token);
    const notifications = db.prepare(`SELECT n.id,n.type,n.title,n.message,n.location_id,l.name AS location_name,
      n.product_id,p.name AS product_name,n.entity_type,n.entity_id,n.is_read,n.is_active,n.created_at,n.read_at,n.resolved_at,
      t.transfer_number,t.status AS transfer_status
      FROM owner_notifications n
      LEFT JOIN locations l ON l.id=n.location_id
      LEFT JOIN products p ON p.id=n.product_id
      LEFT JOIN transfers t ON n.entity_type='transfer' AND n.entity_id=t.id
      ORDER BY n.is_read ASC,n.is_active DESC,n.created_at DESC LIMIT 200`).all();
    const unreadCount = db.prepare("SELECT COUNT(*) AS count FROM owner_notifications WHERE is_read=0 AND is_active=1").get().count;
    return { notifications, unreadCount };
  }

  function markNotificationRead(token, notificationId) {
    auth.requireOwner(token);
    const id = String(notificationId || "").trim();
    if (!id) throw new Error("Select a notification.");
    const result = db.prepare("UPDATE owner_notifications SET is_read=1,read_at=COALESCE(read_at,CURRENT_TIMESTAMP) WHERE id=? AND is_read=0").run(id);
    if (!result.changes && !db.prepare("SELECT id FROM owner_notifications WHERE id=?").get(id)) {
      throw new Error("Notification was not found.");
    }
    return { success:true, changed:result.changes };
  }

  function markAllNotificationsRead(token) {
    auth.requireOwner(token);
    const result = db.prepare("UPDATE owner_notifications SET is_read=1,read_at=COALESCE(read_at,CURRENT_TIMESTAMP) WHERE is_read=0");
    return { success:true, changed:result.run().changes };
  }

  return { getNotifications, markNotificationRead, markAllNotificationsRead };
}

module.exports = { createOwnerNotificationService };
