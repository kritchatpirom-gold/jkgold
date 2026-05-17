-- JKGOLD POS Database Schema
-- Last Updated: 2026-05-01

-- 1. ตารางบันทึกการขาย (Sales Transactions)
CREATE TABLE IF NOT EXISTS public.jkgold_sales_transactions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  branch_email text NOT NULL,
  locked_price numeric NOT NULL,
  amount numeric NOT NULL,
  total_value numeric NOT NULL,
  asset_type text NOT NULL DEFAULT 'gold',
  paid_amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'locked', -- สถานะการส่งของ: locked (ค้างส่ง), completed (รับของแล้ว)
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. ตารางเก็บยอดเงินค้างจ่าย/ยอดเงินโอนเกิน (Branch Credits)
CREATE TABLE IF NOT EXISTS public.jkgold_branch_credits (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  branch_email text NOT NULL UNIQUE,
  balance numeric NOT NULL DEFAULT 0,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. ตารางรายชื่อสาขา/ลูกค้า (Branches)
CREATE TABLE IF NOT EXISTS public.jkgold_branches (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. การตั้งค่าความปลอดภัย (Row Level Security - RLS)
ALTER TABLE public.jkgold_sales_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jkgold_branch_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jkgold_branches ENABLE ROW LEVEL SECURITY;

-- 5. นโยบายสิทธิ์การเข้าถึงข้อมูล (Policies)
-- ให้พนักงาน/ลูกค้าเห็นเฉพาะของตัวเอง ส่วน Admin เห็นทั้งหมด

-- Policy สำหรับตารางสาขา
DROP POLICY IF EXISTS "Public read branches" ON public.jkgold_branches;
CREATE POLICY "Public read branches" ON public.jkgold_branches FOR SELECT USING (true);

-- Policy สำหรับตารางรายการขาย
DROP POLICY IF EXISTS "Allow users to manage their own sales" ON public.jkgold_sales_transactions;
CREATE POLICY "Allow users to manage their own sales" 
ON public.jkgold_sales_transactions 
FOR ALL 
USING (
  branch_email = auth.jwt() ->> 'email' 
  OR (auth.jwt() ->> 'email') = 'admin@jkgold.com'
);

-- Policy สำหรับตารางเครดิตเงินคืน
DROP POLICY IF EXISTS "Manage own credits" ON public.jkgold_branch_credits;
CREATE POLICY "Manage own credits" 
ON public.jkgold_branch_credits 
FOR ALL 
USING (
  branch_email = auth.jwt() ->> 'email' 
  OR (auth.jwt() ->> 'email') = 'admin@jkgold.com'
);

-- 7. ฟังก์ชันพิเศษสำหรับดึงรายชื่อจากระบบ Authen (RPC)
-- ใช้สำหรับหน้าเพิ่มคนเบิกเกิน เพื่อให้ Admin เห็นรายชื่อลูกค้าทั้งหมดใน Supabase Auth
CREATE OR REPLACE FUNCTION public.get_all_users()
RETURNS TABLE(email text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY SELECT au.email::text FROM auth.users au;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_all_users() TO anon, authenticated;

-- 8. แจ้งระบบให้รีโหลด Schema
NOTIFY pgrst, 'reload schema';
