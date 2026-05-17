//const supabaseUrl = 'http://192.168.1.112:54321';
//const supabaseKey = '850181e4652dd023b7a98c58ae0d2d34bd487ee0cc3254aed6eda37307425907';

const supabaseUrl = 'https://laxyvicqrqajcbegfvug.supabase.co';
const supabaseKey = 'sb_publishable_m_3Rtpc2-G4RbIuYjz7gQg_Ch8LLjP2';

export const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

export async function checkSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  return { data, error };
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  return { error };
}
