package com.lifedrop.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.List;

/**
 * Repairs schema left behind by older versions on PostgreSQL, before any other startup step runs.
 * <p>
 * Hibernate (ddl-auto=update) adds new tables and columns but never changes existing CHECK constraints.
 * The first production database was created when {@code Role} had only DONOR and RECIPIENT, so its
 * {@code users_role_check} rejects USER and ADMIN (new sign-ups and the admin bootstrap would fail).
 * Enum values are validated by the application, so the stale constraint is simply dropped.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LegacySchemaRepair implements CommandLineRunner {

    /** Stale enum CHECK constraints to drop: [table, constraint]. */
    private static final List<String[]> STALE_CHECKS = List.<String[]>of(
            new String[]{"users", "users_role_check"}
    );

    private final DataSource dataSource;
    private final JdbcTemplate jdbc;

    public LegacySchemaRepair(DataSource dataSource, JdbcTemplate jdbc) {
        this.dataSource = dataSource;
        this.jdbc = jdbc;
    }

    @Override
    public void run(String... args) {
        try (Connection c = dataSource.getConnection()) {
            if (!c.getMetaData().getDatabaseProductName().toLowerCase().contains("postgres")) {
                return;
            }
        } catch (Exception e) {
            log.warn("Schema repair skipped: {}", e.getMessage());
            return;
        }
        for (String[] t : STALE_CHECKS) {
            Integer found = jdbc.queryForObject(
                    "select count(*) from pg_constraint where conname = ? and conrelid = to_regclass(?)",
                    Integer.class, t[1], t[0]);
            if (found != null && found > 0) {
                jdbc.execute("alter table " + t[0] + " drop constraint " + t[1]);
                log.info("Schema repair: dropped outdated constraint {} on {}", t[1], t[0]);
            }
        }
    }
}
