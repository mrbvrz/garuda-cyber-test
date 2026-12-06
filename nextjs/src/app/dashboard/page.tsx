"use client";

import {
  BarChartIcon,
  ChampionIcon,
  ChartHistogramIcon,
  CrownIcon,
  PieChartIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import {
  ArrowRight01Icon,
  FileEditIcon,
  PlusSignIcon,
  RefreshIcon,
} from "@/components/hugeicons-animated";
import AuthGuard from "@/components/AuthGuard";
import DailyViewsChart from "@/components/DailyViewsChart";
import StatKpiCard, {
  normalizeTrendValues,
  toOverlaySeries,
  type StatKpiCardProps,
  type StatKpiTrend,
} from "@/components/StatKpiCard";
import UserAvatar from "@/components/UserAvatar";
import {
  getServerNullSnapshot,
  getStoredUser,
  getUserRawSnapshot,
  isAdminUser,
  subscribeAuth,
} from "@/lib/auth";
import {
  formatIndonesianDate,
  getPostExcerpt,
  getPostStatusBadgeMeta,
} from "@/lib/format";
import {
  UNSLOP_EASE,
  fadeUpVariants,
  staggerContainerVariants,
} from "@/lib/motion";
import {
  revalidateDashboardStats,
  useDashboardAuthors,
  useDashboardDailyViews,
  useDashboardMyArchive,
  useDashboardMyPosts,
  useDashboardRecentPosts,
  useDashboardStatusCounts,
  useDashboardTopPosts,
  useDashboardTotalPosts,
  useDashboardUsersCount,
  useDashboardViews,
} from "@/lib/swr";
import type { User } from "@/lib/types";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";

const emptySubscribe = () => () => {};

function getTimeGreetingSnapshot(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour <= 10) return "Selamat pagi";
  if (hour >= 11 && hour <= 14) return "Selamat siang";
  if (hour >= 15 && hour <= 17) return "Selamat sore";
  return "Selamat malam";
}

function getServerTimeGreeting(): string {
  return "Halo";
}

interface AuthorChartItem {
  id: number;
  name: string;
  avatar?: string | null;
  posts_count: number;
  isSelf: boolean;
}

interface StatusChartItem {
  key: string;
  label: string;
  value: number;
  color: string;
  dotClass: string;
}

function DashboardContent() {
  const userRaw = useSyncExternalStore(
    subscribeAuth,
    getUserRawSnapshot,
    getServerNullSnapshot,
  );

  const currentUser = useMemo<User | null>(() => {
    if (!userRaw) return getStoredUser();
    try {
      return JSON.parse(userRaw) as User;
    } catch {
      return getStoredUser();
    }
  }, [userRaw]);

  const totalPostsQuery = useDashboardTotalPosts();
  const myPostsQuery = useDashboardMyPosts();
  const viewsQuery = useDashboardViews();
  const usersQuery = useDashboardUsersCount();
  const dailyViewsQuery = useDashboardDailyViews();
  const authorsQuery = useDashboardAuthors();
  const myArchiveQuery = useDashboardMyArchive();
  const statusQuery = useDashboardStatusCounts();
  const recentPostsQuery = useDashboardRecentPosts();
  const topPostsQuery = useDashboardTopPosts();

  const totalPosts = totalPostsQuery.data?.data ?? null;
  const myPosts = myPostsQuery.data?.data ?? null;
  const views = viewsQuery.data?.data ?? null;
  const usersCount = usersQuery.data?.data ?? null;
  const dailyViews = useMemo(
    () => dailyViewsQuery.data?.data.daily_views ?? [],
    [dailyViewsQuery.data],
  );
  const myArchive = myArchiveQuery.data?.data ?? null;
  const statusCounts = statusQuery.data?.data ?? null;
  const recentPosts = recentPostsQuery.data?.data.recent_posts ?? [];
  const topPosts = topPostsQuery.data?.data.top_posts ?? [];

  const error =
    totalPostsQuery.error ??
    myPostsQuery.error ??
    viewsQuery.error ??
    usersQuery.error ??
    dailyViewsQuery.error ??
    authorsQuery.error ??
    myArchiveQuery.error ??
    statusQuery.error ??
    recentPostsQuery.error ??
    topPostsQuery.error ??
    null;

  const handleRefresh = () => {
    void revalidateDashboardStats();
  };

  const authors = useMemo(() => {
    const list = authorsQuery.data?.data.authors ?? [];
    return [...list].toSorted(
      (a, b) => (b.posts_count ?? 0) - (a.posts_count ?? 0),
    );
  }, [authorsQuery.data]);

  const authorChartData = useMemo<AuthorChartItem[]>(
    () =>
      authors.map((author) => {
        const isSelf = Boolean(author.is_current_user);
        return {
          id: author.id,
          name: author.name,
          avatar: author.avatar,
          posts_count: author.posts_count ?? 0,
          isSelf,
        };
      }),
    [authors],
  );

  const statusChartData = useMemo<StatusChartItem[]>(
    () => [
      {
        key: "published",
        label: "Terbit",
        value: statusCounts?.published_posts ?? 0,
        color: "var(--color-success)",
        dotClass: "bg-success",
      },
      {
        key: "scheduled",
        label: "Terjadwal",
        value: statusCounts?.scheduled_posts ?? 0,
        color: "var(--color-info)",
        dotClass: "bg-info",
      },
      {
        key: "draft",
        label: "Draf",
        value: statusCounts?.draft_posts ?? 0,
        color: "var(--color-warning)",
        dotClass: "bg-warning",
      },
    ],
    [statusCounts],
  );

  const statusTotal = statusChartData.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  const contributionTotal = authorChartData.reduce(
    (sum, author) => sum + author.posts_count,
    0,
  );

  const myStatusChartData: StatusChartItem[] = [
    {
      key: "published",
      label: "Terbit",
      value: myArchive?.my_published_posts ?? 0,
      color: "var(--color-success)",
      dotClass: "bg-success",
    },
    {
      key: "scheduled",
      label: "Terjadwal",
      value: myArchive?.my_scheduled_posts ?? 0,
      color: "var(--color-info)",
      dotClass: "bg-info",
    },
    {
      key: "draft",
      label: "Draf",
      value: myArchive?.my_draft_posts ?? 0,
      color: "var(--color-warning)",
      dotClass: "bg-warning",
    },
  ];

  const myArchiveTotal = myArchive?.my_posts ?? 0;
  const myPublishedCount = myArchive?.my_published_posts ?? 0;
  const myDraftCount = myArchive?.my_draft_posts ?? 0;
  const myScheduledCount = myArchive?.my_scheduled_posts ?? 0;
  const myPublishRate =
    myArchiveTotal > 0
      ? Math.round((myPublishedCount / myArchiveTotal) * 100)
      : 0;
  const myArchiveViews = views?.my_views ?? 0;
  const avgViewsPerPublished =
    myPublishedCount > 0 ? Math.round(myArchiveViews / myPublishedCount) : 0;
  const totalArchiveCount = totalPosts?.total_posts ?? myArchiveTotal;
  const mySharePct =
    totalArchiveCount > 0
      ? Math.round((myArchiveTotal / totalArchiveCount) * 100)
      : 0;

  let myStatusOffset = 0;
  const myArchiveGradient = `conic-gradient(${myStatusChartData
    .map((item) => {
      const start = myStatusOffset;
      myStatusOffset +=
        myArchiveTotal > 0 ? (item.value / myArchiveTotal) * 100 : 0;
      return `${item.color} ${start}% ${myStatusOffset}%`;
    })
    .join(", ")})`;

  const maxTopViews = Math.max(1, topPosts[0]?.views_count ?? 1);

  const timeGreeting = useSyncExternalStore(
    emptySubscribe,
    getTimeGreetingSnapshot,
    getServerTimeGreeting,
  );
  const isAdmin = isAdminUser(currentUser);
  const roleLabel = isAdmin ? "Admin Redaksi" : "Penulis";
  const displayName = currentUser?.name?.trim() || "Tim Redaksi";

  const recentViewsSlice = dailyViews.slice(-7);
  const allViewsSeries = normalizeTrendValues(
    recentViewsSlice.map((point) => point.views ?? 0),
    [28, 46, 40, 66, 56, 78, 84],
  );
  const myViewsSeries = normalizeTrendValues(
    recentViewsSlice.map((point) => point.my_views ?? 0),
    [26, 44, 58, 48, 70, 64, 82],
  );

  const viewsTrend = useMemo<StatKpiTrend | null>(() => {
    const series = dailyViews;
    if (series.length < 14) return null;
    const sum = (points: typeof series) =>
      points.reduce((total, point) => total + (point.views ?? 0), 0);
    const previousWeek = sum(series.slice(-14, -7));
    if (previousWeek === 0) return null;
    const currentWeek = sum(series.slice(-7));
    return {
      value: Math.round(((currentWeek - previousWeek) / previousWeek) * 100),
      label: "vs 7 hari lalu",
    };
  }, [dailyViews]);

  const statCards: StatKpiCardProps[] = [
    {
      label: "Total artikel",
      value: (totalPosts?.total_posts ?? 0).toLocaleString("id-ID"),
      loading: totalPostsQuery.isLoading,
      desc: totalPosts
        ? `${totalPosts.scheduled_posts} terjadwal · ${totalPosts.draft_posts} draf`
        : "Ringkasan seluruh arsip",
      chartStroke: "var(--color-base-content)",
      chartStrokeOpacity: 0.34,
      chartFillOpacity: 0.14,
      chartData: toOverlaySeries(
        (totalPosts?.total_posts ?? 0) > 0
          ? [28, 44, 38, 60, 54, 76, 86]
          : [22, 32, 26, 38, 30, 36, 28],
      ),
    },
    {
      label: "Tulisan milik Anda",
      value: (myPosts?.my_posts ?? 0).toLocaleString("id-ID"),
      loading: myPostsQuery.isLoading,
      desc: myPosts
        ? (totalPosts?.total_posts ?? 0) > 0
          ? `${myPosts.my_published_posts} artikel Anda telah terbit`
          : "Belum ada artikel"
        : "Menghitung kontribusi Anda...",
      valueClassName: "text-primary",
      cardClassName: "border-primary/25 bg-base-200 p-5",
      chartStroke: "var(--color-primary)",
      chartStrokeOpacity: 0.68,
      chartFillOpacity: 0.24,
      chartData: toOverlaySeries(myViewsSeries),
    },
    {
      label: "Total dibaca",
      value: (views?.total_views ?? 0).toLocaleString("id-ID"),
      loading: viewsQuery.isLoading,
      trend: viewsTrend,
      desc: views
        ? `${views.my_views.toLocaleString("id-ID")} pembacaan di artikel Anda`
        : "Memuat data pembacaan…",
      chartStroke: "var(--color-success)",
      chartStrokeOpacity: 0.68,
      chartFillOpacity: 0.24,
      chartData: toOverlaySeries(allViewsSeries),
    },
    {
      label: "Penulis terdaftar",
      value: (usersCount?.total_users ?? 0).toLocaleString("id-ID"),
      loading: usersQuery.isLoading,
      desc: currentUser
        ? `Sesi aktif: ${currentUser.name}`
        : "Akun penulis di redaksi",
      chartStroke: "var(--color-info)",
      chartStrokeOpacity: 0.62,
      chartFillOpacity: 0.2,
      chartData: toOverlaySeries(
        (usersCount?.total_users ?? 0) > 0
          ? [24, 38, 48, 44, 66, 72, 82]
          : [20, 30, 24, 36, 28, 32, 26],
      ),
    },
  ];

  return (
    // Motion purpose: signal entry order, tab switches, and data refreshes; no decoration.
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={staggerContainerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Page Header */}
        <motion.div
          variants={fadeUpVariants}
          className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-primary uppercase">
              <span
                className="h-2 w-2 rounded-full bg-primary"
                aria-hidden="true"
              />
              <span>Meja Redaksi HSR · {roleLabel}</span>
            </p>
            <h1 className="mt-1.5 font-headline text-3xl leading-[1.08] font-normal tracking-tight text-base-content sm:text-4xl">
              {timeGreeting}, {displayName}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm font-medium text-base-content/75">
              Pantau ringkasan arsip artikel, tren pembacaan harian, dan
              kontribusi tim penulis dari satu meja kerja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {error && (
              <button
                type="button"
                onClick={handleRefresh}
                className={`${GLASS_BTN_SECONDARY} btn-sm h-9 min-h-9 gap-1.5 px-3 text-xs font-medium`}
              >
                <RefreshIcon size={14} aria-hidden="true" />
                <span>Muat ulang</span>
              </button>
            )}
          </div>
        </motion.div>

        {/* Editorial Highlight Card with Generated Theme Background Overlay */}
        <motion.section
          variants={fadeUpVariants}
          aria-label="Sorotan performa redaksi"
          className="dashboard-highlight-surface relative overflow-hidden rounded-3xl border border-primary/20 p-6 sm:p-7"
        >
          {/* Generated Theme-Aligned Background Artwork Overlay */}
          <Image
            src="/analytics-editorial-bg.png"
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 1152px"
            priority
            aria-hidden="true"
            className="pointer-events-none object-cover object-right opacity-45 dark:opacity-25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-linear-to-r from-base-200/95 via-base-200/70 to-transparent"
          />

          <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-base-content/10 bg-base-100/85 px-3 py-1 text-xs font-medium text-base-content backdrop-blur-xs">
                <span
                  className="h-2 w-2 rounded-full bg-primary"
                  aria-hidden="true"
                />
                <span>Data redaksi terkini</span>
              </div>

              <h2 className="font-sans text-xl leading-[1.2] font-medium tracking-tight text-base-content sm:text-2xl">
                {viewsQuery.isLoading
                  ? "Memuat ringkasan arsip…"
                  : `${(views?.total_views ?? 0).toLocaleString("id-ID")} pembacaan tercatat di seluruh arsip`}
              </h2>

              <p className="max-w-xl text-sm leading-relaxed text-base-content/80">
                {views
                  ? "Pantau tren pembacaan harian, sebaran status naskah, dan kontribusi tim penulis dari satu ruang redaksi."
                  : "Sedang mengambil data pembacaan, status artikel, dan kontribusi tim."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard/posts/create"
                className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
              >
                <PlusSignIcon size={14} aria-hidden="true" />
                <span>Tulis artikel baru</span>
              </Link>
              <Link
                href="/dashboard/posts"
                className={`${GLASS_BTN_SECONDARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
              >
                <span>Buka arsip artikel</span>
                <ArrowRight01Icon size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </motion.section>

        {/* 4 Standalone KPI Stat Cards */}
        <motion.section
          variants={staggerContainerVariants}
          aria-label="Ringkasan statistik redaksi"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {statCards.map((stat) => (
            <motion.div
              key={stat.label}
              variants={fadeUpVariants}
              className="min-w-0"
            >
              <StatKpiCard
                label={stat.label}
                value={stat.value}
                desc={stat.desc}
                trend={stat.trend}
                loading={stat.loading}
                valueClassName={stat.valueClassName}
                cardClassName={stat.cardClassName}
                chartData={stat.chartData}
                chartStroke={stat.chartStroke}
                chartStrokeOpacity={stat.chartStrokeOpacity}
                chartFillOpacity={stat.chartFillOpacity}
              />
            </motion.div>
          ))}
        </motion.section>

        {/* Standalone Daily Views Analytics Chart */}
        <motion.div variants={fadeUpVariants} className="min-w-0">
          <DailyViewsChart
            data={dailyViews}
            title="Grafik dibaca per hari"
            subtitle="Tren pembacaan artikel 14 hari terakhir"
            showSeriesToggle
            isLoading={dailyViewsQuery.isLoading}
          />
        </motion.div>

        {/* Asymmetric 12-Column Editorial Workspace */}
        <motion.div
          variants={fadeUpVariants}
          className="grid gap-6 lg:grid-cols-12"
        >
          {/* Main Recent Articles Table + Author Breakdown (7 cols) */}
          <div className="min-w-0 space-y-6 lg:col-span-7">
            <section className="overflow-hidden rounded-2xl border border-base-content/12 bg-base-200">
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 sm:px-6">
                <div>
                  <h2
                    id="dashboard-recent-posts"
                    className="font-sans text-lg font-medium tracking-tight text-base-content"
                  >
                    Artikel terbaru di arsip
                  </h2>
                  <p className="mt-0.5 text-xs text-base-content/60">
                    Lima artikel terbaru dengan status dan penulisnya
                  </p>
                </div>
                <Link
                  href="/dashboard/posts"
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-primary transition-colors duration-150 hover:bg-base-300/70"
                >
                  <span>Lihat semua</span>
                  <ArrowRight01Icon size={15} aria-hidden="true" />
                </Link>
              </div>

              {recentPostsQuery.isLoading ? (
                <ul className="divide-y divide-base-content/10">
                  {[1, 2, 3, 4, 5].map((row) => (
                    <li
                      key={row}
                      className="flex items-start gap-3.5 px-5 py-4 sm:px-6"
                    >
                      <div className="skeleton h-16 w-16 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="skeleton h-3.5 flex-1 rounded" />
                          <div className="skeleton h-4 w-14 shrink-0 rounded-full" />
                        </div>
                        <div className="skeleton h-2.5 w-full rounded" />
                        <div className="skeleton h-2.5 w-2/3 rounded" />
                        <div className="mt-1 flex items-center gap-2">
                          <div className="skeleton h-5 w-5 rounded-full" />
                          <div className="skeleton h-2.5 w-24 rounded" />
                          <div className="ml-auto skeleton h-2.5 w-28 rounded" />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : recentPosts.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-base-content/70">
                    Belum ada artikel di arsip.
                  </p>
                  <Link
                    href="/dashboard/posts/create"
                    className={`${GLASS_BTN_PRIMARY} btn-sm mt-4 h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                  >
                    <PlusSignIcon size={14} aria-hidden="true" />
                    <span>Tulis artikel pertama</span>
                  </Link>
                </div>
              ) : (
                <ul
                  aria-labelledby="dashboard-recent-posts"
                  className="divide-y divide-base-content/10"
                >
                  <AnimatePresence initial={false}>
                    {recentPosts.map((post) => {
                      const statusMeta = getPostStatusBadgeMeta(
                        post.status,
                        post.published_at,
                      );
                      const views = post.views_count ?? 0;

                      return (
                        <motion.li
                          key={post.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          exit={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.24, ease: UNSLOP_EASE }}
                        >
                          <Link
                            href={`/posts/${post.slug || post.id}`}
                            className="group flex items-start gap-3.5 px-5 py-4 transition-colors duration-150 hover:bg-base-300/35 sm:px-6"
                          >
                            {post.header_image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={post.header_image}
                                alt={`Sampul ${post.title}`}
                                className="h-16 w-16 shrink-0 rounded-xl border border-base-content/10 bg-base-300 object-cover"
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-base-content/10 bg-base-300 text-base-content/45"
                              >
                                <FileEditIcon size={18} aria-hidden="true" />
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="line-clamp-1 flex-1 text-sm font-medium text-base-content transition-colors duration-150 group-hover:text-primary">
                                  {post.title}
                                </h3>
                                <span
                                  className={`badge badge-sm shrink-0 gap-1.5 font-medium ${statusMeta.badgeClass}`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                                    aria-hidden="true"
                                  />
                                  <span>{statusMeta.label}</span>
                                </span>
                              </div>

                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-base-content/60">
                                {getPostExcerpt(post.content, 160) ||
                                  "Belum ada isi naskah."}
                              </p>

                              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                                <span className="inline-flex min-w-0 items-center gap-2">
                                  <UserAvatar
                                    name={post.user?.name}
                                    avatar={post.user?.avatar}
                                    sizeClass="h-5 w-5"
                                  />
                                  <span className="min-w-0 truncate text-xs text-base-content/80">
                                    {post.user?.name ?? "Penulis"}
                                  </span>
                                </span>

                                <span className="inline-flex items-center gap-2 font-mono text-[11px] text-base-content/55 tabular-nums sm:ml-auto">
                                  <span className="inline-flex items-center gap-1">
                                    <HugeiconsIcon
                                      icon={ViewIcon}
                                      size={11}
                                      strokeWidth={1.7}
                                      aria-hidden="true"
                                    />
                                    {views.toLocaleString("id-ID")}
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className="text-base-content/25"
                                  >
                                    ·
                                  </span>
                                  <span>
                                    {formatIndonesianDate(
                                      post.published_at ?? post.created_at,
                                    )}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </Link>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </section>

            {/* Author Contributions + Personal Archive */}
            <div className="grid gap-6 xl:grid-cols-2">
              <section className="rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                      Kontribusi seluruh penulis
                    </h2>
                    <p className="mt-0.5 text-xs text-base-content/60">
                      Sebaran artikel yang ditulis tiap anggota tim
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-base-content/65">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                      <span>Milik Anda</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full bg-base-content/35"
                        aria-hidden="true"
                      />
                      <span>Penulis lain</span>
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  {authorsQuery.isLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3, 4, 5].map((row) => (
                        <div key={row}>
                          <div className="flex items-center gap-2">
                            <div className="skeleton h-5 w-5 shrink-0 rounded-full" />
                            <div className="skeleton h-2.5 w-28 rounded" />
                            <div className="ml-auto skeleton h-2.5 w-6 rounded" />
                            <div className="skeleton h-2.5 w-6 rounded" />
                          </div>
                          <div className="mt-1 skeleton h-1.5 w-full rounded-full" />
                        </div>
                      ))}
                    </div>
                  ) : authorChartData.length === 0 ? (
                    <p className="text-sm text-base-content/65">
                      Belum ada kontribusi penulis.
                    </p>
                  ) : (
                    <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
                      <AnimatePresence initial={false}>
                        {authorChartData.map((author) => {
                          const pct =
                            contributionTotal > 0
                              ? Math.round(
                                  (author.posts_count / contributionTotal) *
                                    100,
                                )
                              : 0;

                          return (
                            <motion.li
                              key={author.id}
                              layout
                              initial={{ opacity: 0, y: 4 }}
                              exit={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.24, ease: UNSLOP_EASE }}
                            >
                              <div className="flex items-center gap-2">
                                <UserAvatar
                                  name={author.name}
                                  avatar={author.avatar}
                                  sizeClass="h-5 w-5"
                                />
                                <span
                                  className={`min-w-0 truncate text-xs ${
                                    author.isSelf
                                      ? "font-semibold text-primary"
                                      : "text-base-content/80"
                                  }`}
                                >
                                  {author.name}
                                </span>
                                <span className="ml-auto shrink-0 font-mono text-xs font-semibold text-base-content tabular-nums">
                                  {author.posts_count.toLocaleString("id-ID")}
                                </span>
                                <span className="w-8 shrink-0 text-right font-mono text-[10px] text-base-content/50 tabular-nums">
                                  {pct}%
                                </span>
                              </div>
                              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-base-300">
                                <motion.div
                                  className={`h-full rounded-full ${
                                    author.isSelf
                                      ? "bg-primary"
                                      : "bg-base-content/30"
                                  }`}
                                  initial={{ width: 0 }}
                                  animate={{
                                    width: `${Math.max(pct > 0 ? 4 : 0, pct)}%`,
                                  }}
                                  transition={{
                                    duration: 0.4,
                                    ease: UNSLOP_EASE,
                                  }}
                                />
                              </div>
                            </motion.li>
                          );
                        })}
                      </AnimatePresence>
                    </ul>
                  )}
                </div>
              </section>

              {/* Personal archive composition */}
              <section
                aria-label="Sebaran arsip saya"
                className="flex h-full flex-col justify-between rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={PieChartIcon}
                      size={16}
                      strokeWidth={1.6}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                      Arsip saya
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-base-content/60">
                    Sebaran status naskah yang Anda tulis
                  </p>

                  {myArchiveQuery.isLoading ? (
                    <div className="mt-5 space-y-5">
                      <div className="flex items-center gap-4">
                        <div className="skeleton h-24 w-24 shrink-0 rounded-full" />
                        <div className="min-w-0 flex-1 space-y-2">
                          {[1, 2, 3].map((row) => (
                            <div key={row} className="flex items-center gap-2">
                              <div className="skeleton h-2 w-2 shrink-0 rounded-full" />
                              <div className="skeleton h-2.5 w-16 rounded" />
                              <div className="ml-auto skeleton h-2.5 w-5 rounded" />
                              <div className="skeleton h-2.5 w-6 rounded" />
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="skeleton h-16 rounded-xl" />
                        <div className="skeleton h-16 rounded-xl" />
                      </div>
                    </div>
                  ) : myArchiveTotal === 0 ? (
                    <div className="mt-6 rounded-xl border border-base-content/10 bg-base-100/70 p-6 text-center">
                      <p className="text-sm text-base-content/65">
                        Anda belum menulis artikel.
                      </p>
                      <Link
                        href="/dashboard/posts/create"
                        className={`${GLASS_BTN_PRIMARY} btn-sm mt-3 h-8 min-h-8 gap-1.5 px-3 text-xs font-medium`}
                      >
                        <PlusSignIcon size={13} aria-hidden="true" />
                        <span>Tulis artikel pertama</span>
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div className="mt-5 flex items-center gap-4">
                        <div
                          role="img"
                          aria-label={`Sebaran arsip saya: ${myStatusChartData
                            .map((item) => `${item.label} ${item.value} artikel`)
                            .join(", ")}`}
                          className="relative h-24 w-24 shrink-0 rounded-full"
                          style={{ background: myArchiveGradient }}
                        >
                          <div className="absolute inset-[9px] flex flex-col items-center justify-center rounded-full bg-base-200">
                            <span className="font-mono text-xl font-bold leading-none text-base-content tabular-nums">
                              {myPublishRate}%
                            </span>
                            <span className="mt-0.5 text-[10px] text-base-content/55">
                              terbit
                            </span>
                          </div>
                        </div>

                        <ul className="min-w-0 flex-1 space-y-2">
                          {myStatusChartData.map((item) => {
                            const pct = Math.round(
                              (item.value / myArchiveTotal) * 100,
                            );

                            return (
                              <li
                                key={item.key}
                                className="flex items-center gap-2 text-[11px]"
                              >
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                                  aria-hidden="true"
                                />
                                <span className="truncate text-base-content/70">
                                  {item.label}
                                </span>
                                <span className="ml-auto font-mono text-xs font-semibold text-base-content tabular-nums">
                                  {item.value}
                                </span>
                                <span className="w-8 text-right font-mono text-[10px] text-base-content/45 tabular-nums">
                                  {pct}%
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      {/* Supplemental Personal Metrics */}
                      <div className="mt-5 grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border border-base-content/10 bg-base-100/75 p-3">
                          <p className="text-[11px] text-base-content/60">
                            Pembacaan saya
                          </p>
                          <p className="mt-1 font-mono text-lg font-semibold leading-none text-base-content tabular-nums">
                            {myArchiveViews.toLocaleString("id-ID")}
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-base-content/50 tabular-nums">
                            {avgViewsPerPublished.toLocaleString("id-ID")} rata-rata/terbit
                          </p>
                        </div>

                        <div className="rounded-xl border border-base-content/10 bg-base-100/75 p-3">
                          <p className="text-[11px] text-base-content/60">
                            Porsi di tim
                          </p>
                          <p className="mt-1 font-mono text-lg font-semibold leading-none text-primary tabular-nums">
                            {mySharePct}%
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-base-content/50 tabular-nums">
                            {myArchiveTotal} dari {totalArchiveCount} artikel
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {!myArchiveQuery.isLoading && myArchiveTotal > 0 && (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-base-content/10 pt-3.5 text-xs">
                    <span className="text-base-content/65">
                      {myDraftCount > 0
                        ? `${myDraftCount} draf siap disunting`
                        : myScheduledCount > 0
                          ? `${myScheduledCount} artikel terjadwal`
                          : "Seluruh naskah sudah terbit"}
                    </span>
                    <Link
                      href="/dashboard/posts"
                      className="inline-flex items-center gap-1 font-medium text-primary transition-opacity hover:opacity-80"
                    >
                      <span>Kelola artikel</span>
                      <ArrowRight01Icon size={13} aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Right narrow column (5 cols): status distribution + rating leaderboard */}
          <aside className="min-w-0 space-y-6 lg:col-span-5">
            {/* Distribusi status artikel: segmented distribution ledger */}
            <section
              aria-label="Distribusi status artikel"
              className="overflow-hidden rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={ChartHistogramIcon}
                      size={16}
                      strokeWidth={1.6}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                      Distribusi Status Artikel
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-base-content/60">
                    Sebaran status naskah di arsip
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  {statusQuery.isLoading ? (
                    <div className="ml-auto skeleton h-6 w-12 rounded-md" />
                  ) : (
                    <p className="font-mono text-2xl font-bold leading-none text-base-content tabular-nums">
                      {statusTotal.toLocaleString("id-ID")}
                    </p>
                  )}
                  <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-base-content/45">
                    Naskah
                  </p>
                </div>
              </div>

              {statusQuery.isLoading ? (
                <div className="mt-5">
                  <div className="skeleton h-2.5 w-full rounded-full" />
                  <div className="mt-3 divide-y divide-base-content/10">
                    {[1, 2, 3].map((row) => (
                      <div
                        key={row}
                        className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="skeleton h-2 w-2 shrink-0 rounded-full" />
                        <div className="skeleton h-3 w-20 rounded" />
                        <div className="ml-auto skeleton h-3 w-8 rounded" />
                        <div className="skeleton h-3 w-7 rounded" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : statusTotal === 0 ? (
                <p className="py-8 text-center text-sm text-base-content/65">
                  Belum ada naskah untuk ditampilkan.
                </p>
              ) : (
                <div className="mt-5">
                  <div
                    role="img"
                    aria-label={`Distribusi status artikel: ${statusChartData
                      .map((item) => `${item.label} ${item.value} artikel`)
                      .join(", ")}`}
                    className="flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-base-300"
                  >
                    {statusChartData
                      .filter((item) => item.value > 0)
                      .map((item) => (
                        <motion.span
                          key={item.key}
                          layout
                          className="h-full rounded-full"
                          initial={{ width: 0 }}
                          animate={{
                            width: `${(item.value / statusTotal) * 100}%`,
                          }}
                          transition={{ duration: 0.4, ease: UNSLOP_EASE }}
                          style={{ backgroundColor: item.color }}
                        />
                      ))}
                  </div>

                  <ul className="mt-3 divide-y divide-base-content/10">
                    {statusChartData.map((item) => {
                      const pct = Math.round((item.value / statusTotal) * 100);
                      return (
                        <li
                          key={item.key}
                          className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                            aria-hidden="true"
                          />
                          <span className="text-sm text-base-content/80">
                            {item.label}
                          </span>
                          <span className="ml-auto font-mono text-sm font-semibold text-base-content tabular-nums">
                            {item.value.toLocaleString("id-ID")}
                          </span>
                          <span className="w-9 text-right font-mono text-xs text-base-content/50 tabular-nums">
                            {pct}%
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>

            {/* Artikel terpopuler: rating leaderboard */}
            <section
              aria-label="Peringkat artikel terpopuler"
              className="overflow-hidden rounded-2xl border border-base-content/12 bg-base-200"
            >
              <div className="flex items-center justify-between gap-2 px-5 py-4 sm:px-6">
                <div>
                  <div className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={ChampionIcon}
                      size={17}
                      strokeWidth={1.7}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                      Artikel Terpopuler
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-base-content/60">
                    Artikel dengan pembacaan terbanyak
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                  <HugeiconsIcon
                    icon={BarChartIcon}
                    size={12}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                  <span>{topPosts.length || 5} teratas</span>
                </span>
              </div>

              {topPostsQuery.isLoading ? (
                <div className="space-y-2 p-4 sm:p-5">
                  {[1, 2, 3, 4, 5].map((row) => (
                    <div
                      key={row}
                      className="flex items-center gap-3 rounded-xl border border-base-content/10 bg-base-100/70 px-3.5 py-3"
                    >
                      <div className="skeleton h-8 w-8 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="skeleton h-3.5 w-3/4 rounded" />
                        <div className="flex items-center gap-2">
                          <div className="skeleton h-5 w-5 rounded-full" />
                          <div className="skeleton h-2.5 w-20 rounded" />
                        </div>
                      </div>
                      <div className="skeleton h-3 w-8 shrink-0 rounded" />
                    </div>
                  ))}
                </div>
              ) : topPosts.length === 0 ? (
                <div className="p-6 text-center text-sm text-base-content/65">
                  Belum ada artikel yang bisa diperingkat.
                </div>
              ) : (
                <div className="space-y-2 p-4 sm:p-5">
                  <AnimatePresence initial={false}>
                    {topPosts.map((post, index) => {
                      const rank = index + 1;
                      const isChampion = rank === 1;
                      const views = post.views_count ?? 0;
                      const magnitudePct = Math.max(
                        6,
                        Math.round((views / maxTopViews) * 100),
                      );
                      const statusMeta = getPostStatusBadgeMeta(
                        post.status,
                        post.published_at,
                      );

                      return (
                        <motion.div
                          key={post.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          exit={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.24, ease: UNSLOP_EASE }}
                        >
                          <Link
                            href={`/posts/${post.slug || post.id}`}
                            className={`group relative block overflow-hidden rounded-xl border px-3.5 py-3 transition-colors duration-150 ${
                              isChampion
                                ? "border-primary/30 bg-primary/6 hover:bg-primary/10"
                                : "border-base-content/10 bg-base-100/70 hover:bg-base-300/40"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`absolute inset-y-0 left-0 ${
                                isChampion
                                  ? "bg-primary/12"
                                  : "bg-base-content/4"
                              }`}
                              style={{ width: `${magnitudePct}%` }}
                            />
                            <div className="relative flex items-center gap-3">
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums ${
                                  isChampion
                                    ? "border-primary/35 bg-primary text-primary-content"
                                    : "border-base-content/12 bg-base-200 text-base-content/70"
                                }`}
                                aria-label={`Peringkat ${rank}`}
                              >
                                {rank}
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <p className="line-clamp-1 text-sm font-medium text-base-content transition-colors duration-150 group-hover:text-primary">
                                    {post.title}
                                  </p>
                                  {isChampion && (
                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                      <HugeiconsIcon
                                        icon={CrownIcon}
                                        size={10}
                                        strokeWidth={2}
                                        aria-hidden="true"
                                      />
                                      <span>Top</span>
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-base-content/60">
                                  <span className="inline-flex min-w-0 items-center gap-2">
                                    <UserAvatar
                                      name={post.user?.name}
                                      avatar={post.user?.avatar}
                                      sizeClass="h-5 w-5"
                                    />
                                    <span className="min-w-0 truncate text-xs text-base-content/80">
                                      {post.user?.name ?? "Penulis"}
                                    </span>
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className="h-1 w-1 shrink-0 rounded-full bg-base-content/25"
                                  />
                                  <span
                                    className={`badge badge-xs gap-1 font-medium ${statusMeta.badgeClass}`}
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                                      aria-hidden="true"
                                    />
                                    <span>{statusMeta.label}</span>
                                  </span>
                                </div>
                              </div>

                              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-sm font-semibold text-base-content tabular-nums">
                                <HugeiconsIcon
                                  icon={ViewIcon}
                                  size={13}
                                  strokeWidth={1.7}
                                  className={
                                    isChampion
                                      ? "text-primary"
                                      : "text-base-content/45"
                                  }
                                  aria-hidden="true"
                                />
                                <span>{views.toLocaleString("id-ID")}</span>
                              </span>
                            </div>
                          </Link>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </section>
          </aside>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
