-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  theme TEXT DEFAULT 'dark',
  primary_color TEXT DEFAULT '#8b5cf6',
  font_family TEXT DEFAULT 'Inter',
  profile_effect TEXT DEFAULT 'none',
  is_public BOOLEAN DEFAULT true,
  show_compatibility BOOLEAN DEFAULT true,
  allow_dms BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create dilemmas table
CREATE TABLE IF NOT EXISTS dilemmas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  question TEXT NOT NULL,
  choices TEXT[] NOT NULL,
  category TEXT,
  is_anonymous BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  author_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create responses table
CREATE TABLE IF NOT EXISTS responses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  choice_index INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  dilemma_id UUID REFERENCES dilemmas(id) ON DELETE CASCADE,
  UNIQUE(user_id, dilemma_id)
);

-- Create personality_traits table
CREATE TABLE IF NOT EXISTS personality_traits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  trait TEXT NOT NULL,
  score DECIMAL(3,2) NOT NULL,
  confidence DECIMAL(3,2) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(user_id, trait)
);

-- Create compatibility_scores table
CREATE TABLE IF NOT EXISTS compatibility_scores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  score DECIMAL(3,2) NOT NULL,
  match_type TEXT NOT NULL,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_a_id UUID REFERENCES users(id) ON DELETE CASCADE,
  user_b_id UUID REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(user_a_id, user_b_id)
);

-- Create mutual_dilemmas table
CREATE TABLE IF NOT EXISTS mutual_dilemmas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
  dilemma_id UUID REFERENCES dilemmas(id) ON DELETE CASCADE,
  sender_response INTEGER,
  receiver_response INTEGER
);

-- Create friends table
CREATE TABLE IF NOT EXISTS friends (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_a_id UUID REFERENCES users(id) ON DELETE CASCADE,
  user_b_id UUID REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(user_a_id, user_b_id)
);

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  related_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  related_dilemma_id UUID REFERENCES dilemmas(id) ON DELETE SET NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_dilemmas_author_id ON dilemmas(author_id);
CREATE INDEX IF NOT EXISTS idx_dilemmas_is_active ON dilemmas(is_active);
CREATE INDEX IF NOT EXISTS idx_responses_user_id ON responses(user_id);
CREATE INDEX IF NOT EXISTS idx_responses_dilemma_id ON responses(dilemma_id);
CREATE INDEX IF NOT EXISTS idx_personality_traits_user_id ON personality_traits(user_id);
CREATE INDEX IF NOT EXISTS idx_compatibility_scores_user_a ON compatibility_scores(user_a_id);
CREATE INDEX IF NOT EXISTS idx_compatibility_scores_user_b ON compatibility_scores(user_b_id);
CREATE INDEX IF NOT EXISTS idx_mutual_dilemmas_sender ON mutual_dilemmas(sender_id);
CREATE INDEX IF NOT EXISTS idx_mutual_dilemmas_receiver ON mutual_dilemmas(receiver_id);
CREATE INDEX IF NOT EXISTS idx_friends_user_a ON friends(user_a_id);
CREATE INDEX IF NOT EXISTS idx_friends_user_b ON friends(user_b_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);

-- Enable RLS (Row Level Security)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE dilemmas ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE personality_traits ENABLE ROW LEVEL SECURITY;
ALTER TABLE compatibility_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE mutual_dilemmas ENABLE ROW LEVEL SECURITY;
ALTER TABLE friends ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Users can only see their own profile
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can view active dilemmas
CREATE POLICY "Anyone can view active dilemmas" ON dilemmas FOR SELECT USING (is_active = true);
CREATE POLICY "Users can view own dilemmas" ON dilemmas FOR SELECT USING (auth.uid() = author_id);
CREATE POLICY "Users can create dilemmas" ON dilemmas FOR INSERT WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Users can update own dilemmas" ON dilemmas FOR UPDATE USING (auth.uid() = author_id);

-- Users can manage their own responses
CREATE POLICY "Users can view own responses" ON responses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create responses" ON responses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own responses" ON responses FOR UPDATE USING (auth.uid() = user_id);

-- Personality traits policies
CREATE POLICY "Users can view own personality traits" ON personality_traits FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own personality traits" ON personality_traits FOR ALL USING (auth.uid() = user_id);

-- Compatibility scores policies
CREATE POLICY "Users can view compatibility scores" ON compatibility_scores FOR SELECT USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);
CREATE POLICY "Users can manage compatibility scores" ON compatibility_scores FOR ALL USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);

-- Mutual dilemmas policies
CREATE POLICY "Users can view own mutual dilemmas" ON mutual_dilemmas FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);
CREATE POLICY "Users can create mutual dilemmas" ON mutual_dilemmas FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "Users can update own mutual dilemmas" ON mutual_dilemmas FOR UPDATE USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- Friends policies
CREATE POLICY "Users can view own friendships" ON friends FOR SELECT USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);
CREATE POLICY "Users can manage own friendships" ON friends FOR ALL USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);

-- Notifications policies
CREATE POLICY "Users can view own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can manage own notifications" ON notifications FOR ALL USING (auth.uid() = user_id);

-- Public profiles policy
CREATE POLICY "Public profiles are viewable by anyone" ON profiles FOR SELECT USING (is_public = true);

-- Function to automatically create profile when user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (new.id, new.username);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically create profile
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
