import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Sparkles, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import type { College, Department } from "../types";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input, Select } from "../components/ui/Input";

const loginSchema = z.object({
  email: z.string().email("Enter a valid university email"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: "Student (Aarav)", email: "aarav.cs@snpsu.edu.in" },
  { label: "Student (Diya)", email: "diya.aiml@snpsu.edu.in" },
  { label: "Organizer", email: "organizer@snpsu.edu.in" },
  { label: "Teacher / Judge", email: "dr.sharma@snpsu.edu.in" },
  { label: "College Admin", email: "admin@snpsu.edu.in" },
  { label: "Super Admin", email: "superadmin@snpsu.edu.in" },
];

export function LoginPage() {
  const { login, pushToast } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setServerError("");
    try {
      await login(data.email, data.password);
      navigate("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid credentials";
      setServerError(msg);
      pushToast({ title: "Sign in failed", message: msg, tone: "error" });
    }
  };

  const quickFill = (email: string) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", "Password@123", { shouldValidate: true });
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14 space-y-6">
      <Card className="p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-electric-500 to-violet-600 flex items-center justify-center mx-auto shadow-glow">
            <KeyRound className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold text-white">Sign in to CAMPUSX</h1>
          <p className="text-slate-400">Sapthagiri NPS University Event &amp; Hackathon Portal</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="University Email"
            type="email"
            placeholder="you@snpsu.edu.in"
            error={errors.email?.message}
            {...register("email")}
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            error={errors.password?.message}
            {...register("password")}
          />
          {serverError && (
            <p role="alert" className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
              {serverError}
            </p>
          )}
          <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
            Sign In
          </Button>
        </form>

        <div className="pt-4 border-t border-white/10 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-electric-400" />
            Demo Role Quick-Fill (Password@123)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => quickFill(acc.email)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white/5 hover:bg-electric-500/15 border border-white/10 hover:border-electric-500/40 text-xs font-medium text-slate-200 text-left transition-colors"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-sm text-slate-400">
          New student at SNPSU?{" "}
          <Link to="/register" className="text-electric-400 hover:text-electric-300 font-semibold">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}

const registerSchema = z.object({
  full_name: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  roll_no: z.string().min(4, "Enter your USN / Roll Number (e.g. 1SG23CS101)"),
  dept_id: z.coerce.number().min(1, "Select your department"),
  year: z.coerce.number().min(1).max(4),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerUser, pushToast } = useAuth();
  const navigate = useNavigate();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    Promise.all([
      api.get<College[]>("/api/meta/colleges"),
      api.get<Department[]>("/api/meta/departments"),
    ])
      .then(([cols, depts]) => {
        setColleges(cols);
        setDepartments(depts);
      })
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { year: 3 },
  });

  const onSubmit = async (data: RegisterForm) => {
    setServerError("");
    try {
      const dept = departments.find((d) => d.id === data.dept_id);
      await registerUser({
        ...data,
        college_id: dept?.college_id || colleges[0]?.id,
      });
      navigate("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not register";
      setServerError(msg);
      pushToast({ title: "Registration error", message: msg, tone: "error" });
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <Card className="p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-electric-500 flex items-center justify-center mx-auto shadow-glow-violet">
            <UserPlus className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold text-white">Join CAMPUSX</h1>
          <p className="text-slate-400">Create your Sapthagiri NPS University student profile</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Full Name"
            placeholder="e.g. Priya Sharma"
            error={errors.full_name?.message}
            {...register("full_name")}
          />
          <Input
            label="University Email"
            type="email"
            placeholder="priya.cs@snpsu.edu.in"
            error={errors.email?.message}
            {...register("email")}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Roll No / USN"
              placeholder="1SG23CS088"
              error={errors.roll_no?.message}
              {...register("roll_no")}
            />
            <Select label="Year of Study" error={errors.year?.message} {...register("year")}>
              <option value={1}>1st Year</option>
              <option value={2}>2nd Year</option>
              <option value={3}>3rd Year</option>
              <option value={4}>4th Year</option>
            </Select>
          </div>
          <Select label="Department" error={errors.dept_id?.message} {...register("dept_id")}>
            <option value="">Select Department…</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>
          <Input
            label="Password"
            type="password"
            placeholder="At least 6 characters"
            error={errors.password?.message}
            {...register("password")}
          />

          {serverError && (
            <p role="alert" className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
              {serverError}
            </p>
          )}
          <Button type="submit" variant="violet" loading={isSubmitting} className="w-full">
            Create Student Account
          </Button>
        </form>

        <p className="text-center text-sm text-slate-400">
          Already registered?{" "}
          <Link to="/login" className="text-electric-400 hover:text-electric-300 font-semibold">
            Sign in here
          </Link>
        </p>
      </Card>
    </div>
  );
}
