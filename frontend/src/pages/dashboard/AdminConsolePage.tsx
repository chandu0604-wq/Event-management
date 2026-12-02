import { useCallback, useEffect, useState } from "react";
import { Building2, Check, Layers, MapPin, Shield, Trash2, UserPlus, Users, X } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { College, Department, GalleryItem, User, UserRole, Venue } from "../../types";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, Select } from "../../components/ui/Input";

type AdminTab = "colleges" | "departments" | "venues" | "users" | "gallery";

export function AdminConsolePage() {
  const { pushToast } = useAuth();
  const [tab, setTab] = useState<AdminTab>("venues");
  const [colleges, setColleges] = useState<College[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);

  const loadAll = useCallback(async () => {
    const [cols, depts, vens, usrs, gals] = await Promise.all([
      api.get<College[]>("/api/meta/colleges"),
      api.get<Department[]>("/api/meta/departments"),
      api.get<Venue[]>("/api/meta/venues?include_inactive=true"),
      api.get<User[]>("/api/admin/users"),
      api.get<GalleryItem[]>("/api/gallery?approved_only=false"),
    ]);
    setColleges(cols);
    setDepartments(depts);
    setVenues(vens);
    setUsers(usrs);
    setGallery(gals);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateCollege = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api.post("/api/admin/colleges", {
        name: form.get("name"),
        code: form.get("code"),
        location: form.get("location"),
      });
      e.currentTarget.reset();
      pushToast({ title: "College Added", message: "Campus unit saved.", tone: "success" });
      await loadAll();
    } catch (err) {
      pushToast({ title: "Error", message: err instanceof Error ? err.message : "Failed", tone: "error" });
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api.post("/api/admin/departments", {
        name: form.get("name"),
        code: form.get("code"),
        college_id: Number(form.get("college_id")),
      });
      e.currentTarget.reset();
      pushToast({ title: "Department Added", message: "Department created.", tone: "success" });
      await loadAll();
    } catch (err) {
      pushToast({ title: "Error", message: err instanceof Error ? err.message : "Failed", tone: "error" });
    }
  };

  const handleCreateVenue = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api.post("/api/admin/venues", {
        name: form.get("name"),
        capacity: Number(form.get("capacity")),
        location: form.get("location"),
        amenities: form.get("amenities"),
        college_id: Number(form.get("college_id")),
      });
      e.currentTarget.reset();
      pushToast({ title: "Venue Created", message: "Campus space added.", tone: "success" });
      await loadAll();
    } catch (err) {
      pushToast({ title: "Error", message: err instanceof Error ? err.message : "Failed", tone: "error" });
    }
  };

  const handleCreateUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api.post("/api/admin/users", {
        full_name: form.get("full_name"),
        email: form.get("email"),
        password: form.get("password"),
        role: form.get("role") as UserRole,
        college_id: Number(form.get("college_id")) || null,
        dept_id: Number(form.get("dept_id")) || null,
      });
      e.currentTarget.reset();
      pushToast({ title: "User Created", message: "Staff/Faculty account provisioned.", tone: "success" });
      await loadAll();
    } catch (err) {
      pushToast({ title: "Error", message: err instanceof Error ? err.message : "Failed", tone: "error" });
    }
  };

  const toggleGalleryApproval = async (item: GalleryItem, approved: boolean) => {
    await api.patch(`/api/gallery/${item.id}/approve`, { admin_approved: approved });
    pushToast({
      title: approved ? "Media Approved" : "Media Hidden",
      message: item.caption || "Gallery updated",
      tone: "success",
    });
    await loadAll();
  };

  const deleteGallery = async (id: number) => {
    await api.del(`/api/gallery/${id}`);
    pushToast({ title: "Deleted", message: "Gallery item removed." });
    await loadAll();
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: "venues", label: `Venues (${venues.length})`, icon: <MapPin className="w-4 h-4" /> },
    { id: "users", label: `Users & Teachers (${users.length})`, icon: <Users className="w-4 h-4" /> },
    { id: "departments", label: `Departments (${departments.length})`, icon: <Layers className="w-4 h-4" /> },
    { id: "colleges", label: `Colleges (${colleges.length})`, icon: <Building2 className="w-4 h-4" /> },
    { id: "gallery", label: `Gallery Moderation (${gallery.filter((g) => !g.admin_approved).length})`, icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-white">University Admin Console</h1>
        <p className="text-slate-400">
          Manage Sapthagiri NPS University colleges, departments, faculty/teachers, venues, and gallery approvals.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Button
            key={t.id}
            variant={tab === t.id ? "primary" : "secondary"}
            icon={t.icon}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* Venues CRUD */}
      {tab === "venues" && (
        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-xl font-bold text-white">Add Campus Venue</h2>
            <form onSubmit={handleCreateVenue} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
              <Input label="Venue Name" name="name" placeholder="Ramanujan Auditorium" required />
              <Input label="Capacity" name="capacity" type="number" defaultValue={150} required />
              <Input label="Location" name="location" placeholder="Block B, 2nd Floor" required />
              <Select label="College" name="college_id" defaultValue={colleges[0]?.id}>
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="primary">
                Add Venue
              </Button>
            </form>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {venues.map((v) => (
              <Card key={v.id} className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-white">{v.name}</h3>
                    <Badge tone={v.is_active ? "emerald" : "rose"}>{v.is_active ? "Active" : "Inactive"}</Badge>
                  </div>
                  <p className="text-sm text-slate-300">{v.location}</p>
                  <p className="text-xs text-slate-400">
                    Capacity: {v.capacity} • {v.college_name}
                  </p>
                  {v.amenities && <p className="text-xs text-electric-400 pt-1">{v.amenities}</p>}
                </div>
                <Button
                  variant="ghost"
                  aria-label={`Deactivate ${v.name}`}
                  onClick={async () => {
                    await api.del(`/api/admin/venues/${v.id}`);
                    await loadAll();
                  }}
                >
                  <Trash2 className="w-4 h-4 text-rose-400" />
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Users & Teachers CRUD */}
      {tab === "users" && (
        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-electric-400" />
              Provision Teacher / Organizer / Admin
            </h2>
            <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <Input label="Full Name" name="full_name" placeholder="Dr. Kavya Murthy" required />
              <Input label="Email" name="email" type="email" placeholder="kavya@snpsu.edu.in" required />
              <Input label="Temporary Password" name="password" type="password" defaultValue="Password@123" required />
              <Select label="Role" name="role" defaultValue="teacher">
                <option value="teacher">Teacher (Faculty / Judge)</option>
                <option value="organizer">Event Organizer</option>
                <option value="college_admin">College Admin</option>
                <option value="student">Student</option>
              </Select>
              <Select label="Department" name="dept_id" defaultValue={departments[0]?.id}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="violet">
                Create Account
              </Button>
            </form>
          </Card>

          <Card className="p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-slate-400 uppercase text-xs">
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Dept / USN</th>
                  <th className="py-3 pr-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-white">{u.full_name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={u.role === "teacher" ? "violet" : u.role.includes("admin") ? "amber" : "blue"}>
                        {u.role.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      {u.dept_code || "—"} {u.roll_no ? `• ${u.roll_no}` : ""}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={u.is_active ? "emerald" : "rose"}>{u.is_active ? "Active" : "Disabled"}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Departments CRUD */}
      {tab === "departments" && (
        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-xl font-bold text-white">Add Department</h2>
            <form onSubmit={handleCreateDepartment} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <Input label="Department Name" name="name" placeholder="Data Science & Analytics" required />
              <Input label="Code" name="code" placeholder="DS" required />
              <Select label="College" name="college_id" defaultValue={colleges[0]?.id}>
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="primary">
                Add Department
              </Button>
            </form>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {departments.map((d) => (
              <Card key={d.id} className="p-5 flex items-center justify-between gap-3">
                <div>
                  <Badge tone="blue">{d.code}</Badge>
                  <h3 className="font-bold text-white mt-2">{d.name}</h3>
                  <p className="text-xs text-slate-400">{d.college_name}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Colleges CRUD */}
      {tab === "colleges" && (
        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-xl font-bold text-white">Add Campus / College</h2>
            <form onSubmit={handleCreateCollege} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <Input label="College Name" name="name" placeholder="SNPSU School of Robotics" required />
              <Input label="Code" name="code" placeholder="SNPSU-ROB" required />
              <Input label="Location" name="location" placeholder="Bengaluru Campus" required />
              <Button type="submit" variant="primary">
                Add College
              </Button>
            </form>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {colleges.map((c) => (
              <Card key={c.id} className="p-5 space-y-1">
                <Badge tone="violet">{c.code}</Badge>
                <h3 className="text-lg font-bold text-white pt-1">{c.name}</h3>
                <p className="text-sm text-slate-400">{c.location}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Gallery Moderation */}
      {tab === "gallery" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {gallery.map((g) => (
            <Card key={g.id} className="p-4 space-y-3">
              <img src={g.media_url} alt={g.caption || "Gallery"} className="rounded-xl w-full aspect-video object-cover" />
              <div className="flex items-center justify-between gap-2">
                <Badge tone={g.admin_approved ? "emerald" : "amber"}>
                  {g.admin_approved ? "Approved" : "Pending Approval"}
                </Badge>
                <span className="text-xs text-slate-400">{g.dept_code}</span>
              </div>
              <p className="text-sm text-slate-200">{g.caption}</p>
              <div className="flex gap-2">
                {!g.admin_approved ? (
                  <Button
                    variant="primary"
                    onClick={() => toggleGalleryApproval(g, true)}
                    icon={<Check className="w-4 h-4" />}
                    className="flex-1"
                  >
                    Approve
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => toggleGalleryApproval(g, false)}
                    icon={<X className="w-4 h-4" />}
                    className="flex-1"
                  >
                    Unpublish
                  </Button>
                )}
                <Button variant="danger" aria-label="Delete photo" onClick={() => deleteGallery(g.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
