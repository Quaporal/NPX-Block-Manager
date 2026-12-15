# Tests

PHPUnit tests for the PHP layer, using the WordPress test suite (`wp-phpunit`).

```bash
composer install
composer test
```

**The suite empties the database it connects to.** Never point it at a real site.

Settings come from environment variables (defaults in brackets):

| Variable | Meaning |
|---|---|
| `WP_CORE_DIR` | A WordPress core directory (a normal WordPress install works; it is only read) |
| `NPX_BM_TEST_DB_NAME` | Throwaway database [`npx_bm_tests`] |
| `NPX_BM_TEST_DB_USER` / `NPX_BM_TEST_DB_PASSWORD` | [`root` / empty] |
| `NPX_BM_TEST_DB_HOST` | [`127.0.0.1`] |

Create the database once (`CREATE DATABASE npx_bm_tests CHARACTER SET utf8mb4;`). With Laragon on Windows, put its `php.exe` on `PATH` first, because the test suite runs sub-processes with `php`.

| File | Covers |
|---|---|
| `test-name-list.php` | Blocks/patterns lists: reads never write, `save()` strips filtered names, autoload flags |
| `test-upgrader.php` | `NPX_BM_Upgrader` migration to schema version 1 |
| `test-settings.php` | Category overrides, per-post-type blocks, post type eligibility and visibility |
| `test-rest.php` | Permissions, argument validation and results of every endpoint |

GitHub Actions (`.github/workflows/ci.yml`) runs lint, the version check and these tests on PHP 7.4 and 8.3.
