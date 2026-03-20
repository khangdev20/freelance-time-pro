"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { User, Building, Loader2, Camera, Briefcase, Link as LinkIcon, Clock, CheckCircle2, X } from "lucide-react";
import { HeaderProfile } from "@/components/layout/header-profile";

export default function ProfilePage() {
  const [session, setSession] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [stats, setStats] = useState<{ totalHours: number; projectsCompleted: number }>({ totalHours: 0, projectsCompleted: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Common Fields
  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Freelancer Fields
  const [jobTitle, setJobTitle] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  

  
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");

  const [errorMSG, setErrorMSG] = useState("");
  const [successMSG, setSuccessMSG] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        fetchProfile(session.user.id);
        fetchStats(session.access_token);
      } else {
        setLoading(false);
      }
    });
  }, []);

  const fetchProfile = async (id: string) => {
    try {
      const { data, error } = await supabase
        .from("users")
        .select("*")
        .eq("external_id", id)
        .single();
        
      if (error) throw error;

      setUserProfile(data);
      setFullName(data.full_name || "");
      setAvatarUrl(data.avatar_url || "");
      setJobTitle(data.job_title || "");
      setBio(data.bio || "");
      setSkills(data.skills || []);

      setGithubUrl(data.github_url || "");
      setLinkedinUrl(data.linkedin_url || "");
      setPortfolioUrl(data.portfolio_url || "");
    } catch (err) {
      console.error(err);
    } finally {
      if (userProfile?.role !== "Freelancer") {
        setLoading(false); // If org, don't wait on stats to unhide
      }
    }
  };

  const fetchStats = async (access_token: string) => {
    try {
      const res = await fetch("/api/profile/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token }),
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch(err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMSG("");
    setSuccessMSG("");
    
    try {
      const { error } = await supabase
        .from("users")
        .update({
          full_name: fullName,
          avatar_url: avatarUrl,
          job_title: jobTitle,
          bio,
          skills,

          github_url: githubUrl,
          linkedin_url: linkedinUrl,
          portfolio_url: portfolioUrl,
        })
        .eq("id", userProfile.id);
        
      if (error) throw error;
      setSuccessMSG("Profile updated successfully!");
    } catch (err: any) {
      setErrorMSG(err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      setErrorMSG("");

      if (!event.target.files || event.target.files.length === 0) {
        throw new Error("You must select an image to upload.");
      }

      const file = event.target.files[0];
      const fileExt = file.name.split(".").pop();
      const fileName = `${userProfile.id}-${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      let { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      setAvatarUrl(data.publicUrl);
    } catch (error: any) {
      setErrorMSG(error.message);
    } finally {
      setUploading(false);
    }
  };

  const addSkill = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && skillInput.trim()) {
      e.preventDefault();
      const newSkill = skillInput.trim();
      if (!skills.includes(newSkill)) {
        setSkills([...skills, newSkill]);
      }
      setSkillInput("");
    }
  };

  const removeSkill = (skillToRemove: string) => {
    setSkills(skills.filter(s => s !== skillToRemove));
  };


  if (loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!session) return <div className="flex h-screen items-center justify-center p-8 text-center text-muted-foreground">Please log in to manage your profile.</div>;

  const isOrg = userProfile?.role === "Organisation";
  const isFreelancer = userProfile?.role === "Freelancer";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <header className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-primary to-primary/70 shadow-lg shadow-primary/20">
            {isOrg ? <Building className="h-5 w-5 text-primary-foreground" /> : <User className="h-5 w-5 text-primary-foreground" />}
          </div>
          <h1 className="text-2xl font-bold">
            Account <span className="text-primary">Profile</span>
          </h1>
        </div>
        <div>
          <HeaderProfile />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        
        {/* Main Settings Panel */}
        <div className="space-y-6">
          <form id="profile-form" onSubmit={handleUpdate} className="space-y-6">
            
            {/* Common Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">General Information</CardTitle>
                <CardDescription>Update your personal name and identity details.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {errorMSG && <div className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive font-medium">{errorMSG}</div>}
                {successMSG && <div className="rounded-lg bg-emerald-500/15 p-3 text-sm text-emerald-600 font-medium">{successMSG}</div>}

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Full Name</label>
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Role (Locked)</label>
                    <Input
                      value={userProfile?.role || "Freelancer"}
                      readOnly
                      disabled
                      className="bg-muted cursor-not-allowed text-muted-foreground font-medium"
                    />
                  </div>
                </div>

                {isOrg && userProfile?.company_name && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Organisation / Company</label>
                    <Input
                      value={userProfile.company_name}
                      readOnly
                      disabled
                      className="bg-muted cursor-not-allowed"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Freelancer Specific Info */}
            {isFreelancer && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl">Professional Info</CardTitle>
                    <CardDescription>Tell clients what you do and highlight your core skills.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Job Title</label>
                      <Input
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="e.g. Senior Fullstack Developer"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Bio</label>
                      <Textarea
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="A short summary of your professional experience..."
                        className="h-24"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Skills</label>
                      <div className="rounded-lg border bg-card px-3 py-2 flex flex-wrap gap-2 items-center min-h-[42px]">
                        {skills.map((skill) => (
                          <span key={skill} className="flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground transition-all">
                            {skill}
                            <button
                              type="button"
                              onClick={() => removeSkill(skill)}
                              className="text-muted-foreground hover:text-foreground inline-flex ml-1 focus:outline-none"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                        <input
                          className="flex-1 bg-transparent text-sm focus:outline-none min-w-[120px]"
                          placeholder={skills.length === 0 ? "Type a skill and hit Enter..." : "Add another..."}
                          value={skillInput}
                          onChange={(e) => setSkillInput(e.target.value)}
                          onKeyDown={addSkill}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">Press enter to add tags.</p>
                    </div>


                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl flex items-center gap-2"><LinkIcon className="h-5 w-5" /> Links & Portfolio</CardTitle>
                    <CardDescription>Connect platforms displaying your work history.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">GitHub</label>
                        <Input
                          value={githubUrl}
                          onChange={(e) => setGithubUrl(e.target.value)}
                          placeholder="https://github.com/..."
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">LinkedIn</label>
                        <Input
                          value={linkedinUrl}
                          onChange={(e) => setLinkedinUrl(e.target.value)}
                          placeholder="https://linkedin.com/in/..."
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-sm font-medium">Personal Portfolio</label>
                        <Input
                          value={portfolioUrl}
                          onChange={(e) => setPortfolioUrl(e.target.value)}
                          placeholder="https://yourwebsite.com"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            <div className="flex justify-end border-t pt-6 bg-background sticky bottom-0 z-10 pb-4">
              <Button type="submit" disabled={saving || uploading} size="lg" className="w-full sm:w-auto shadow-md">
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </div>

        {/* Sidebar Space */}
        <div className="space-y-6">
          {/* Avatar Module */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg text-center">Your Avatar</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center space-y-4">
              <div className="relative group overflow-hidden rounded-full border-4 border-background bg-muted shadow-md flex items-center justify-center h-36 w-36 transition-transform hover:scale-105 duration-300">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <User className="h-14 w-14 text-muted-foreground/50" />
                )}
                <label 
                  className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100"
                  htmlFor="avatar-upload"
                >
                  {uploading ? <Loader2 className="h-6 w-6 animate-spin text-white" /> : <Camera className="h-6 w-6 text-white" />}
                </label>
                <input
                  type="file"
                  id="avatar-upload"
                  className="hidden"
                  accept="image/*"
                  onChange={uploadAvatar}
                  disabled={uploading}
                />
              </div>
              <p className="text-xs text-center text-muted-foreground leading-relaxed px-4">
                Click to upload a profile picture. Max size 2MB.
              </p>
            </CardContent>
          </Card>

          {/* Work History Summary Module */}
          {isFreelancer && (
            <Card className="bg-gradient-to-br from-card to-primary/5 border-primary/10 overflow-hidden">
              <div className="h-1 w-full bg-primary/20" />
              <CardHeader className="pb-3 text-center">
                <CardTitle className="text-base flex items-center justify-center gap-1.5">
                  <Briefcase className="h-4 w-4 text-primary" /> Work History
                </CardTitle>
                <CardDescription className="text-xs">
                  A verifiable snapshot from your TimeLogs.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 py-2">
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-lg bg-background/50 p-3 outline outline-1 outline-border/50">
                    <p className="text-xs text-muted-foreground mb-1 font-medium tracking-tight">Total Hours</p>
                    <p className="text-2xl font-bold font-mono text-primary flex justify-center items-center gap-1.5">
                      <Clock className="h-4 w-4 text-primary/70" /> {stats.totalHours}
                    </p>
                  </div>
                  <div className="rounded-lg bg-background/50 p-3 outline outline-1 outline-border/50">
                    <p className="text-xs text-muted-foreground mb-1 font-medium tracking-tight">Projects</p>
                    <p className="text-2xl font-bold font-mono text-emerald-600 flex justify-center items-center gap-1">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600/70" /> {stats.projectsCompleted}
                    </p>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="pt-2 pb-4 px-6 justify-center">
                <p className="text-[11px] text-muted-foreground text-center">
                  Stats are strictly read-only and automatically updated.
                </p>
              </CardFooter>
            </Card>
          )}

        </div>
      </div>
    </div>
  );
}
