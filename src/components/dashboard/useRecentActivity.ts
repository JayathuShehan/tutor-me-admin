"use client";

import type { DashboardRecentActivityItem } from "@/store/api/splits/dashboard";
import { useFetchInquiriesQuery } from "@/store/api/splits/inquiries";
import { useFetchRequestForTutorsQuery } from "@/store/api/splits/request-tutor";
import { useFetchTutorsQuery } from "@/store/api/splits/tutors";
import type { Inquiry, RequestTutors, Tutor } from "@/types/response-types";
import { useCallback, useMemo } from "react";

export type RecentActivityFilter = "all" | "tutor" | "tutorRequest" | "inquiry";

export const RECENT_ACTIVITY_PAGE_SIZE = 10;

const SORT_BY = "createdAt:desc";

export type RecentActivityDateRange = {
  from: Date | null;
  to: Date | null;
};

const toTimestampValue = (value: string) => {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

/**
 * Converts the selected local days into inclusive ISO bounds for the API
 * (`createdFrom` = start of first day, `createdTo` = end of last day), so the
 * backend filters by the admin's local calendar days. A missing `to` means a
 * single day.
 */
const getCreatedAtParams = (range?: RecentActivityDateRange) => {
  if (!range?.from) return {};
  const to = range.to ?? range.from;

  return {
    createdFrom: new Date(
      range.from.getFullYear(),
      range.from.getMonth(),
      range.from.getDate(),
    ).toISOString(),
    createdTo: new Date(
      to.getFullYear(),
      to.getMonth(),
      to.getDate(),
      23,
      59,
      59,
      999,
    ).toISOString(),
  };
};

const fromTutor = (tutor: Tutor): DashboardRecentActivityItem => ({
  type: "tutor",
  id: tutor.id,
  name: tutor.fullName || tutor.name,
  email: tutor.email,
  status: tutor.status,
  timestamp: tutor.createdAt,
});

const fromTutorRequest = (
  request: RequestTutors,
): DashboardRecentActivityItem => ({
  type: "tutorRequest",
  id: request.id,
  name: request.name,
  grade: request.grade,
  medium: request.medium,
  status: request.status,
  timestamp: request.createdAt,
});

const fromInquiry = (inquiry: Inquiry): DashboardRecentActivityItem => ({
  type: "inquiry",
  id: inquiry.id,
  senderName: inquiry.sender?.name ?? "",
  senderEmail: inquiry.sender?.email ?? "",
  message: inquiry.message,
  timestamp: inquiry.createdAt,
});

/**
 * Paginated, filterable recent activity built from the existing read-only
 * list endpoints (tutors, tutor requests, inquiries).
 *
 * - Single type: uses that endpoint's own server-side pagination.
 * - "all": fetches the newest `page * pageSize` records of each type, merges
 *   them by timestamp and slices out the requested page. The newest N records
 *   overall are always within the newest N of each source, so the slice is exact.
 * - Date range: sent to the API as `createdFrom` / `createdTo`; the backend
 *   filters, so totals and pagination stay server-side.
 */
export const useRecentActivity = (
  filter: RecentActivityFilter,
  page: number,
  dateRange?: RecentActivityDateRange,
  pageSize: number = RECENT_ACTIVITY_PAGE_SIZE,
) => {
  const isAll = filter === "all";
  const { createdFrom, createdTo } = getCreatedAtParams(dateRange);

  const queryArgs = {
    page: isAll ? 1 : page,
    limit: isAll ? page * pageSize : pageSize,
    sortBy: SORT_BY,
    ...(createdFrom && createdTo ? { createdFrom, createdTo } : {}),
  };

  const tutorsQuery = useFetchTutorsQuery(queryArgs, {
    skip: !isAll && filter !== "tutor",
  });
  const requestsQuery = useFetchRequestForTutorsQuery(queryArgs, {
    skip: !isAll && filter !== "tutorRequest",
  });
  const inquiriesQuery = useFetchInquiriesQuery(queryArgs, {
    skip: !isAll && filter !== "inquiry",
  });

  const activeQueries = [
    { active: isAll || filter === "tutor", query: tutorsQuery },
    { active: isAll || filter === "tutorRequest", query: requestsQuery },
    { active: isAll || filter === "inquiry", query: inquiriesQuery },
  ]
    .filter(({ active }) => active)
    .map(({ query }) => query);

  const tutorsData = tutorsQuery.data;
  const requestsData = requestsQuery.data;
  const inquiriesData = inquiriesQuery.data;

  const { items, totalResults } = useMemo(() => {
    const tutorItems = (tutorsData?.results ?? []).map(fromTutor);
    const requestItems = (requestsData?.results ?? []).map(fromTutorRequest);
    const inquiryItems = (inquiriesData?.results ?? []).map(fromInquiry);

    if (filter === "tutor") {
      return { items: tutorItems, totalResults: tutorsData?.totalResults ?? 0 };
    }
    if (filter === "tutorRequest") {
      return {
        items: requestItems,
        totalResults: requestsData?.totalResults ?? 0,
      };
    }
    if (filter === "inquiry") {
      return {
        items: inquiryItems,
        totalResults: inquiriesData?.totalResults ?? 0,
      };
    }

    const merged = [...tutorItems, ...requestItems, ...inquiryItems].sort(
      (a, b) => toTimestampValue(b.timestamp) - toTimestampValue(a.timestamp),
    );
    const start = (page - 1) * pageSize;

    return {
      items: merged.slice(start, start + pageSize),
      totalResults:
        (tutorsData?.totalResults ?? 0) +
        (requestsData?.totalResults ?? 0) +
        (inquiriesData?.totalResults ?? 0),
    };
  }, [filter, inquiriesData, page, pageSize, requestsData, tutorsData]);

  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));

  const refetchTutors = tutorsQuery.refetch;
  const refetchRequests = requestsQuery.refetch;
  const refetchInquiries = inquiriesQuery.refetch;

  // Only refetch queries that are running; RTK Query throws for skipped ones.
  const refetch = useCallback(() => {
    if (isAll || filter === "tutor") refetchTutors();
    if (isAll || filter === "tutorRequest") refetchRequests();
    if (isAll || filter === "inquiry") refetchInquiries();
  }, [filter, isAll, refetchInquiries, refetchRequests, refetchTutors]);

  return {
    items,
    totalResults,
    totalPages,
    isLoading: activeQueries.some((query) => query.isLoading),
    isFetching: activeQueries.some((query) => query.isFetching),
    isError: activeQueries.some((query) => query.isError),
    refetch,
  };
};
