export async function sendLinePushNotification(message) {
  try {
    console.log('Attempting to call /api/line...');
    const response = await fetch('/api/line', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ message })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Server responded with error:', response.status, errorText);
      alert(`แจ้งเตือน LINE ล้มเหลว (${response.status}): ${errorText}`);
    } else {
      console.log('LINE Notification sent successfully via Backend');
    }
  } catch (err) {
    console.error('Notification error:', err);
    alert('เกิดข้อผิดพลาดในการเรียก API: ' + err.message);
  }
}

/**
 * Checks the daily total and sends notification if threshold reached.
 */
export async function checkAndNotifyThreshold(supabase, currentTransactionValue) {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('jkgold_sales_transactions')
      .select('total_value')
      .gte('created_at', startOfDay.toISOString());

    if (error) throw error;

    const totalBefore = data.reduce((sum, item) => sum + Number(item.total_value), 0) - Number(currentTransactionValue);
    const totalAfter = totalBefore + Number(currentTransactionValue);
    const threshold = 5000000;

    if (totalAfter >= threshold) {
      const message = `🔔 แจ้งเตือน JKGOLD\nยอดขายรวมวันนี้ครบ 5,000,000 บาทแล้ว!\n\nยอดรวมล่าสุด: ${new Intl.NumberFormat('th-TH').format(totalAfter)} บาท\nรายการล่าสุด: ${new Intl.NumberFormat('th-TH').format(currentTransactionValue)} บาท`;
      await sendLinePushNotification(message);
    }
  } catch (err) {
    console.error('Threshold check failed:', err);
  }
}
