import { getDashboardData } from "./actions";
import { CheckCircle2, TrendingUp, Users, LayoutGrid, DollarSign } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function AdminDashboardPage() {
  const data = await getDashboardData();
  
  const totalBudgetConsumedPercentage = data.totalBudget > 0 
    ? Math.min((data.totalBurnRate / data.totalBudget) * 100, 100) 
    : 0;

  return (
    <div className="container mx-auto p-6 max-w-7xl animate-in fade-in duration-500">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 flex items-center gap-2">
          <LayoutGrid className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
          Organisation Overview
        </h1>
        <p className="text-muted-foreground mt-2">Financial health and active project analytics.</p>
      </div>

      <div className="flex flex-col gap-6">
        
        {/* Module A: Financial Health Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900/50 transition-all hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Burn Rate (Month)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
                <DollarSign className="h-6 w-6 text-emerald-500" />
                {data.totalBurnRate.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1 font-medium">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">+2.5%</span> from last month
              </p>
            </CardContent>
          </Card>
          
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900/50 transition-all hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Budget vs. Actual</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex justify-between text-sm mb-3">
                <span className="font-semibold text-slate-700 dark:text-slate-300">${data.totalBurnRate.toLocaleString()} consumed</span>
                <span className="text-muted-foreground">of ${data.totalBudget.toLocaleString()}</span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${totalBudgetConsumedPercentage > 90 ? 'bg-red-500' : 'bg-indigo-500'} transition-all duration-1000 ease-in-out`}
                  style={{ width: `${totalBudgetConsumedPercentage}%` }}
                />
              </div>
            </CardContent>
          </Card>
          
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm bg-indigo-50 dark:bg-indigo-900/20 transition-all hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">Active Members</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold flex items-center gap-2 text-indigo-900 dark:text-indigo-50">
                <Users className="h-6 w-6 text-indigo-500" />
                {data.activeMembersCount}
              </div>
              <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-2 flex items-center gap-1 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Currently In-shift
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Mid Section: Projects & side panels */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          
          {/* Module B: Project Management Grid */}
          <div className="lg:col-span-3 space-y-4">
            <h2 className="text-xl font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200">
              Active Projects
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.projects.map(project => {
                const percentage = project.budgetLimit ? Math.min((project.totalCost / project.budgetLimit) * 100, 100) : 0;
                
                return (
                  <Card key={project.id} className={`rounded-2xl border ${project.isOverBudget ? 'border-red-300 dark:border-red-900/50 bg-red-50/30 dark:bg-red-900/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'} shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow`}>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg font-semibold text-slate-800 dark:text-slate-100">{project.name}</CardTitle>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant={project.status === "ACTIVE" ? "default" : "secondary"} className="px-2 py-0">
                              {project.status.charAt(0) + project.status.slice(1).toLowerCase()}
                            </Badge>
                            <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                              <Users className="h-3.5 w-3.5 text-slate-400" /> {project.membersCount}
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-2">
                      <div className="mb-5">
                        <div className="flex justify-between text-xs mb-1.5 font-medium">
                          <span className={project.isOverBudget ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-700 dark:text-slate-300 font-semibold"}>
                            ${project.totalCost.toLocaleString()}
                          </span>
                          <span className="text-muted-foreground">
                            {project.budgetLimit ? `$${project.budgetLimit.toLocaleString()} Limit` : 'No Budget Set'}
                          </span>
                        </div>
                        {project.budgetLimit && (
                          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-1000 ${project.isOverBudget ? 'bg-red-500' : 'bg-emerald-500'}`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button className="text-xs px-3 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white rounded-lg transition-colors w-full text-center font-medium shadow-sm">
                          Timesheets
                        </button>
                        <button className="text-xs px-3 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white rounded-lg transition-colors w-full text-center font-medium shadow-sm">
                          Edit Budget
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              
              {data.projects.length === 0 && (
                <div className="col-span-full py-12 text-center text-muted-foreground">
                  No projects found.
                </div>
              )}
            </div>
          </div>
          
          {/* Module D: Currency Settings Sidebar */}
          <div className="lg:col-span-1">
             <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm h-full bg-slate-50 dark:bg-slate-900/50">
                <CardHeader className="pb-4">
                  <CardTitle className="text-sm font-medium uppercase tracking-wider text-slate-600 dark:text-slate-400">Currency Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-5">
                    <div className="p-4 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-100 dark:border-slate-800">
                      <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1">Base Currency</p>
                      <div className="flex items-center gap-2 font-bold text-xl text-slate-800 dark:text-slate-200">
                        <DollarSign className="h-5 w-5 text-emerald-500" /> USD
                      </div>
                    </div>
                    
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Today's Market Rates</p>
                      {Object.entries(data.exchangeRates).filter(([c]) => c !== 'USD').map(([currency, rate]) => (
                        <div key={currency} className="flex justify-between items-center text-sm p-2.5 hover:bg-white dark:hover:bg-slate-800 rounded-lg transition-colors cursor-default border border-transparent hover:border-slate-100 dark:hover:border-slate-700">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                            1 USD
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-mono font-medium bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-md">
                            {currency === 'VND' ? "" : (rate < 1 ? "£" : "€")}{rate.toLocaleString()} {currency}
                          </span>
                        </div>
                      ))}
                    </div>
                    
                    <div className="pt-5 border-t border-slate-200 dark:border-slate-800 mt-2">
                      <label className="flex items-center justify-between cursor-pointer group">
                        <span className="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">Show Local</span>
                        <div className="relative inline-flex h-5 w-9 items-center rounded-full bg-slate-200 dark:bg-slate-700 transition-colors group-hover:bg-slate-300 dark:group-hover:bg-slate-600">
                          <span className="inline-block h-4 w-4 translate-x-1 rounded-full bg-white shadow-sm transition-transform"></span>
                        </div>
                      </label>
                    </div>
                  </div>
                </CardContent>
             </Card>
          </div>
        </div>

        {/* Module C: Detailed Table */}
        <div className="mt-6">
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 overflow-hidden">
            <CardHeader className="bg-slate-50/80 dark:bg-slate-900/80 border-b border-slate-100 dark:border-slate-800 py-4">
              <CardTitle className="text-lg font-bold text-slate-800 dark:text-slate-200">Detailed Project Budgets</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="text-[11px] font-bold text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-900/50 uppercase tracking-wider backdrop-blur-sm">
                  <tr>
                    <th className="px-6 py-4">Project Name</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Hours Logged</th>
                    <th className="px-6 py-4 text-right">Total Burn ($)</th>
                    <th className="px-6 py-4 text-right">Remaining ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {data.projects.map(project => (
                    <tr key={project.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                      <td className="px-6 py-4 font-semibold text-slate-900 dark:text-slate-100">
                        {project.name}
                        {project.isOverBudget && (
                          <span className="ml-3 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400 ring-1 ring-inset ring-red-600/20">
                            Over Budget
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={project.status === "ACTIVE" ? "default" : "outline"} className={`${project.status === "ACTIVE" ? "bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900" : "text-slate-500"} text-[10px] uppercase font-bold`}>
                          {project.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right tabular-nums text-slate-600 dark:text-slate-400 font-medium">
                        {project.totalHours}<span className="text-slate-400 dark:text-slate-500">h</span>
                      </td>
                      <td className={`px-6 py-4 text-right tabular-nums font-bold ${project.isOverBudget ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        ${project.totalCost.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-right tabular-nums font-semibold">
                        {project.budgetLimit ? (
                          <span className={project.remainingBudget && project.remainingBudget < 0 ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded-md' : 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-1 rounded-md'}>
                            ${project.remainingBudget?.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600 italic px-2 py-1">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {data.projects.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                        No financial data available to display.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}
