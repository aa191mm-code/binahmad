/* إعدادات الموقع — هذا هو الملف الوحيد الذي تحتاج تعديله عند النشر */
window.FT = window.FT || {};
FT.config = {
  siteName: 'شجرة عائلة البن أحمد',
  familyName: 'البن أحمد',

  // اتركهما فارغين للحفظ المحلي على الجهاز فقط.
  // عند تعبئتهما يتحول الموقع تلقائياً إلى الحفظ السحابي المشترك (راجع README).
  supabaseUrl: 'https://bglkfyydudczqmlnjaku.supabase.co',
  supabaseAnonKey: 'sb_publishable_Yzuo6lw8rTmraRkhFC4vLQ_oeVM5-Ua',

  // لوحة أرقام على الجوال في شاشة الدخول. اجعلها false إذا غيّرت رمز العائلة إلى حروف.
  gateNumeric: true,

  // المفتاح العام للإشعارات (المفتاح السري داخل قاعدة البيانات فقط)
  pushKey: 'BFzA9NCDcP2Qq4WuS5OBXe9E5V2UmxGyywpg4usQKycLhfMh50_Uaf3zPSkuUdw2YDXTg9C2zQofL37c4TQnm40',

  founderId: 'hussain',
  maxAudioMB: 45,
};

/* الفروع: المفتاح هو نفسه اسم الصلاحية */
FT.branches = {
  root:   'أصل العائلة',
  amena:  'فرع آمنة',
  wahab:  'فرع عبدالوهاب',
  hassan: 'فرع حسن',
  ali:    'فرع علي',
  khamis: 'فرع خميس',
};
FT.roleName = r => (r === 'admin' ? 'المشرف العام' : FT.branches[r] || '');
