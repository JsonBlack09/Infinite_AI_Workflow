"""Regression tests for the publication check in check_docs.py."""
import unittest

from check_docs import check_execution_record


class ExecutionRecordTest(unittest.TestCase):
    sample = """# Проверка 1.2.3
**Статус** Проверено для выпуска
**Среда** Тестовый профиль VS Code на Windows
**Первоисточник** Схема установленного CLI
**Сценарий** Два обращения по 49 токенов
**Ожидание** 98 в списке и сводке
**Результат** Журнал, список и сводка показали 98
**Ограничения** Ответы модели заданы локально
"""

    def test_completed_record_for_current_version(self):
        self.assertEqual(list(check_execution_record(self.sample, "1.2.3")), [])

    def test_block_incomplete_or_stale_records(self):
        cases = {
            "absent": "",
            "stale": self.sample.replace("1.2.3", "1.2.2"),
            "local": self.sample.replace("Проверено для выпуска", "Локальная проверка"),
            "conflicting": self.sample + "**Статус** Не проверено\n",
            "empty result": self.sample.replace("Журнал, список и сводка показали 98", "  "),
        }
        for case, record in cases.items():
            with self.subTest(case=case):
                self.assertTrue(list(check_execution_record(record, "1.2.3")))
        for field in self.sample.splitlines()[1:]:
            with self.subTest(missing=field):
                self.assertTrue(list(check_execution_record(self.sample.replace(field, ""), "1.2.3")))


if __name__ == "__main__":
    unittest.main()
